import { Module } from '@nestjs/common';
import { RetailersController } from './retailers.controller';
import { WholesaleModule } from '../wholesale/wholesale.module';

@Module({
  imports: [WholesaleModule],
  controllers: [RetailersController],
})
export class RetailersModule {}
