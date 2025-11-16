import { Controller, Get, Post, Param, UseGuards, Req, Put } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { AuthGuard } from "@nestjs/passport";
import { RolesGuard } from "../common/roles.guard";

@Controller()
export class OrdersController {
  constructor(private svc: OrdersService) {}

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Get("orders")
  async list(@Req() req: any) {
    return this.svc.listOrdersForUser(req.user.userId);
  }

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Get("orders/:id")
  async get(@Req() req: any, @Param("id") id: string) {
    return this.svc.getOrder(req.user.userId, id);
  }

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Post("orders")
  async checkout(@Req() req: any) {
    return this.svc.checkoutFromCart(req.user.userId);
  }

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Put("orders/:id/cancel")
  async cancel(@Req() req: any, @Param("id") id: string) {
    return this.svc.cancelOrder(req.user.userId, id);
  }
}
