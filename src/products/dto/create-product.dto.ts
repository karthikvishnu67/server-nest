import { IsNotEmpty, IsOptional, IsNumber, Min } from 'class-validator';

export class CreateProductDto {
  @IsNotEmpty()
  title: string;

  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  stock?: number;

  @IsOptional()
  region?: string;

  @IsOptional()
  metadata?: any;
}
