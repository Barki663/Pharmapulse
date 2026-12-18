import { IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  // Company staff may use employeeCode + companyId. Platform/company admins use email or phone.
  @IsOptional() @IsString() identifier?: string;
  @IsOptional() @IsString() employeeCode?: string;
  @IsString() @MinLength(8) password!: string;
}

export class ChangePasswordDto {
  @IsString() @MinLength(8) currentPassword!: string;
  @IsString() @MinLength(12) newPassword!: string;
}
