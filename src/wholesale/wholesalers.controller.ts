import { Controller, Post, Get, Param, Body, UseGuards, Req, Put } from '@nestjs/common';
import { WholesalersService } from './wholesalers.service';
import { CreateWholesalerDto } from './dto/create-wholesaler.dto';
import { CreateWholesaleProductDto } from './dto/create-wholesale-product.dto';
import { CreateWholesaleOrderDto } from './dto/create-wholesale-order.dto';
import { ApproveOrderDto } from './dto/approve-order.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';

@Controller('wholesalers')
export class WholesalersController {
  constructor(private svc: WholesalersService) {}

  // Create wholesaler: must be authenticated and WHOLESALER/ADMIN
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('WHOLESALER', 'ADMIN')
  @Post()
  async create(@Body() dto: CreateWholesalerDto, @Req() req: any) {
    const ownerId = req.user?.userId;
    return this.svc.createWholesaler({ name: dto.name, metadata: dto.metadata, ownerId });
  }

  // Public list
  @Get()
  async list() {
    return this.svc.listWholesalers();
  }

  // Public list of wholesaler's wholesale products
  @Get(':id/products')
  async products(@Param('id') id: string) {
    return this.svc.getWholesaleProducts(id);
  }

  // Upsert wholesale product: owner only
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('WHOLESALER', 'ADMIN')
  @Post(':id/products')
  async upsertProduct(@Param('id') id: string, @Body() dto: CreateWholesaleProductDto, @Req() req: any) {
    return this.svc.upsertWholesaleProduct(id, { productId: dto.productId, wholesalePrice: dto.wholesalePrice, stock: dto.stock, metadata: dto.metadata }, req.user.userId);
  }

  // Retailer places order to wholesaler
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('RETAILER', 'ADMIN')
  @Post(':id/orders')
  async placeOrder(@Param('id') id: string, @Body() dto: CreateWholesaleOrderDto, @Req() req: any) {
    return this.svc.createWholesaleOrder(req.user.userId, id, dto.items, dto['deliveryDate']);
  }

  // Wholesaler views incoming orders
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('WHOLESALER', 'ADMIN')
  @Get(':id/orders')
  async incoming(@Param('id') id: string, @Req() req: any) {
    return this.svc.getIncomingOrders(id, req.user.userId);
  }

  // Approve order
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('WHOLESALER', 'ADMIN')
  @Put('orders/:orderId/approve')
  async approve(@Param('orderId') orderId: string, @Body() dto: ApproveOrderDto, @Req() req: any) {
    return this.svc.approveOrder(orderId, req.user.userId, { invoiceTotal: dto.invoiceTotal, deliveryDate: dto.deliveryDate });
  }

  // Reject order
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('WHOLESALER', 'ADMIN')
  @Put('orders/:orderId/reject')
  async reject(@Param('orderId') orderId: string, @Req() req: any) {
    return this.svc.rejectOrder(orderId, req.user.userId);
  }
}
