import { IsArray, ArrayMinSize, IsNotEmpty, IsInt, Min } from 'class-validator';

class ItemDto {
  @IsNotEmpty()
  wholesaleProductId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateWholesaleOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  items: ItemDto[];
  deliveryDate?: string;
}
