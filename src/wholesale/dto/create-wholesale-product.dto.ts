import { IsNotEmpty, IsNumber, Min, IsOptional } from 'class-validator';

export class CreateWholesaleProductDto {
  @IsNotEmpty()
  productId: string;

  @IsNumber()
  @Min(0)
  wholesalePrice: number;

  @IsNumber()
  @Min(0)
  stock: number;

  @IsOptional()
  metadata?: any;
}
