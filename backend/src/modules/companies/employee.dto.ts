import { IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';

export class CreateEmployeeDto {
  @IsString() @Length(2, 100) fullName!: string;
  @IsEmail() email!: string;
  @IsOptional() @IsString() @Length(6, 32) phone?: string;
  @IsString() @Matches(/^(?:00\d{4}|0\d{4}|[1-9]\d{3})$/) employeeCode!: string;
  @IsIn(['RSM', 'ASM', 'MR']) designation!: 'RSM' | 'ASM' | 'MR';
  @IsString() @Length(12, 128) temporaryPassword!: string;
  @IsOptional() @IsUUID() territoryId?: string;
  @IsOptional() @IsUUID() regionId?: string;
  @IsOptional() @IsUUID() areaId?: string;
  @IsOptional() @IsUUID() managerUserId?: string;
}

export class TransferEmployeeDto {
  @IsOptional() @IsUUID() territoryId?: string;
  @IsOptional() @IsUUID() regionId?: string;
  @IsOptional() @IsUUID() areaId?: string;
  @IsOptional() @IsUUID() managerUserId?: string;
}
