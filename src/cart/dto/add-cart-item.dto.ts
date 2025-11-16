import { IsNotEmpty, IsInt, Min } from "class-validator";

export class AddCartItemDto {
  @IsNotEmpty()
  productId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}
