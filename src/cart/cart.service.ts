import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CartService {
  constructor(private prisma: PrismaService) {}

  async getOrCreateCartForUser(userId: string) {
    let cart = await this.prisma.cart.findUnique({ where: { userId }, include: { items: { include: { product: true } } } });
    if (!cart) {
      cart = await this.prisma.cart.create({ data: { userId }, include: { items: { include: { product: true } } } });
    }
    return cart;
  }

  async viewCart(userId: string) {
    return this.getOrCreateCartForUser(userId);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException("Product not found");
    if (quantity <= 0) throw new BadRequestException("Quantity must be >= 1");

    const cart = await this.getOrCreateCartForUser(userId);

    const existing = await this.prisma.cartItem.findFirst({ where: { cartId: cart.id, productId } });
    if (existing) {
      const updated = await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: { increment: quantity } },
        include: { product: true },
      });
      return updated;
    }

    return this.prisma.cartItem.create({
      data: { cartId: cart.id, productId, quantity },
      include: { product: true },
    });
  }

  async removeItem(userId: string, cartItemId: string) {
    const cart = await this.getOrCreateCartForUser(userId);
    const item = await this.prisma.cartItem.findUnique({ where: { id: cartItemId } });
    if (!item || item.cartId !== cart.id) throw new NotFoundException("Cart item not found");
    await this.prisma.cartItem.delete({ where: { id: cartItemId } });
    return { deleted: true };
  }

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCartForUser(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return { cleared: true };
  }
}
