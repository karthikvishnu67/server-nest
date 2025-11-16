import { IsNumber, Min, IsOptional } from 'class-validator';

export class ApproveOrderDto {
  @IsOptional()
  invoiceTotal?: number;

  @IsOptional()
  deliveryDate?: string;
}
