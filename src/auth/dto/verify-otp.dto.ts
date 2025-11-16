import { IsEmail, IsString, IsOptional, IsEnum } from 'class-validator';
import { UserRole } from '@prisma/client';

export class VerifyOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  code: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole; // CUSTOMER | RETAILER | WHOLESALER
}
