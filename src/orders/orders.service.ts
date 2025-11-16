import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async listOrdersForUser(userId: string) {
    return this.prisma.order.findMany({
      where: { customerId: userId },
      include: { items: { include: { product: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async getOrder(userId: string, orderId: string) {
    const ord = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { include: { product: true } } },
    });
    if (!ord) throw new NotFoundException("Order not found");
    if (ord.customerId !== userId) throw new BadRequestException("Not your order");
    return ord;
  }

  async checkoutFromCart(userId: string) {
    // find cart
    const cart = await this.prisma.cart.findUnique({ where: { userId }, include: { items: true } });
    if (!cart || (cart.items || []).length === 0) throw new BadRequestException("Cart is empty");

    // compute total and verify stock (outside transaction)
    let total = 0;
    for (const it of cart.items) {
      const product = await this.prisma.product.findUnique({ where: { id: it.productId } });
      if (!product) throw new NotFoundException("Product not found: " + it.productId);
      if (product.stock < it.quantity) throw new BadRequestException(`Insufficient stock for product ${product.id}`);
      total += Number(product.price) * it.quantity;
    }

    // create order and items in a transaction, decrement product stock
    const order = await this.prisma.$transaction(async (tx) => {
      // build items data using tx to guarantee consistent reads inside the transaction
      const itemsData: { productId: string; quantity: number; price: number }[] = [];
      for (const it of cart.items) {
        const p = await tx.product.findUnique({ where: { id: it.productId } });
        if (!p) throw new NotFoundException("Product not found in transaction: " + it.productId);
        itemsData.push({
          productId: it.productId,
          quantity: it.quantity,
          price: Number(p.price),
        });
      }

      // create the order with items
      const created = await tx.order.create({
        data: {
          customerId: userId,
          total,
          status: "PENDING",
          items: {
            create: itemsData.map((it) => ({
              productId: it.productId,
              quantity: it.quantity,
              price: it.price,
            })),
          },
        },
        include: { items: { include: { product: true } } },
      });

      // decrement stocks
      for (const it of cart.items) {
        await tx.product.update({ where: { id: it.productId }, data: { stock: { decrement: it.quantity } } });
      }

      // clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return created;
    });

    return order;
  }

  async cancelOrder(userId: string, orderId: string) {
    const ord = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!ord) throw new NotFoundException("Order not found");
    if (ord.customerId !== userId) throw new BadRequestException("Not your order");
    if (ord.status !== "PENDING") throw new BadRequestException("Only pending orders can be cancelled");

    // revert stock and set status CANCELLED
    await this.prisma.$transaction(async (tx) => {
      for (const it of ord.items) {
        await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.quantity } } });
      }
      await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
    });

    return { cancelled: true };
  }
}
