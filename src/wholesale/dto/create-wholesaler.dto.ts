import { IsNotEmpty, IsOptional } from 'class-validator';

export class CreateWholesalerDto {
  @IsNotEmpty()
  name: string;

  @IsOptional()
  metadata?: any;
}
