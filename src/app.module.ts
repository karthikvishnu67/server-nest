import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { WholesaleModule } from './wholesale/wholesale.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';
import { RetailersModule } from './retailers/retailers.module';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    AuthModule,
    ProductsModule,
    WholesaleModule,
    CartModule,
    OrdersModule,
    RetailersModule,
  ],
})
export class AppModule {}
