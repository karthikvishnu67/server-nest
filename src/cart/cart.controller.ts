import { Controller, Post, Get, Delete, Param, Body, UseGuards, Req } from "@nestjs/common";
import { CartService } from "./cart.service";
import { AddCartItemDto } from "./dto/add-cart-item.dto";
import { AuthGuard } from "@nestjs/passport";
import { RolesGuard } from "../common/roles.guard";

@Controller("cart")
export class CartController {
  constructor(private svc: CartService) {}

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Get()
  async view(@Req() req: any) {
    return this.svc.viewCart(req.user.userId);
  }

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Post("items")
  async add(@Req() req: any, @Body() dto: AddCartItemDto) {
    return this.svc.addItem(req.user.userId, dto.productId, dto.quantity);
  }

  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Delete("items/:id")
  async remove(@Req() req: any, @Param("id") id: string) {
    return this.svc.removeItem(req.user.userId, id);
  }
}
