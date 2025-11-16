import { Module } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { OrdersController } from "./orders.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { CartModule } from "../cart/cart.module";
import { PassportModule } from "@nestjs/passport";

@Module({
  imports: [PrismaModule, CartModule, PassportModule],
  providers: [OrdersService],
  controllers: [OrdersController],
})
export class OrdersModule {}
