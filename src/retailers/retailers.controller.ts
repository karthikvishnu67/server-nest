import { Controller, Get, Param, NotFoundException } from '@nestjs/common';
import { WholesalersService } from '../wholesale/wholesalers.service';

@Controller('retailers')
export class RetailersController {
  constructor(private readonly wholesalersSvc: WholesalersService) {}

  @Get(':id/proxy-products')
  async proxyProducts(@Param('id') id: string) {
    const res = await this.wholesalersSvc.getProxyProductsForRetailer(id);
    if (res === null) throw new NotFoundException('Retailer not found');
    return res;
  }
}
