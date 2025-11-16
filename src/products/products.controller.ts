import { Controller, Get, Query, Param, DefaultValuePipe, ParseIntPipe, NotFoundException } from '@nestjs/common';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly svc: ProductsService) {}

  @Get()
  async list(
    @Query('categoryId') categoryId?: string,
    @Query('q') q?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('minQuantity') minQuantity?: string,
    @Query('maxQuantity') maxQuantity?: string,
    @Query('inStock') inStock?: string,
    @Query('region') region?: string,
    @Query('availableBefore') availableBefore?: string,
    @Query('availableAfter') availableAfter?: string,
    @Query('hasWholesale') hasWholesale?: string,
    @Query('sort') sort?: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset?: number,
  ) {
    const payload = {
      categoryId,
      q,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      minQuantity: minQuantity ? Number(minQuantity) : undefined,
      maxQuantity: maxQuantity ? Number(maxQuantity) : undefined,
      inStock: inStock === 'true' ? true : undefined,
      region,
      availableBefore,
      availableAfter,
      hasWholesale: hasWholesale === 'true' ? true : undefined,
      limit,
      offset,
      sort,
    };
    return this.svc.listProducts(payload);
  }

  @Get(':id')
  async details(@Param('id') id: string) {
    const p = await this.svc.getProductDetails(id);
    if (!p) throw new NotFoundException('Product not found');
    return p;
  }

  @Get(':id/cheapest-offer')
  async cheapestOffer(@Param('id') id: string) {
    const o = await this.svc.getCheapestOffer(id);
    if (!o) throw new NotFoundException('No available offers for this product');
    return o;
  }
}
