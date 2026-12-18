import { IsArray, IsDateString, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateExpenseDto {
  @IsDateString() expenseDate!: string;
  @IsIn(['FUEL_TRANSPORT','FOOD','HOTEL_ACCOMMODATION','OTHER']) category!: string;
  @IsIn(['LOCAL','OUTSTATION']) dutyType!: string;
  @IsNumber() @Min(0) amount!: number;
  @IsOptional() @IsArray() @IsString({ each: true }) stations?: string[];
  @IsOptional() @IsString() @MaxLength(120) startStation?: string;
  @IsOptional() @IsString() @MaxLength(120) endStation?: string;
  @IsOptional() @IsNumber() @Min(0) kilometers?: number;
  @IsOptional() @IsNumber() @Min(0) fare?: number;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
}

export class SetExpensePolicyDto {
  @IsIn(['MR','ASM','RSM']) designation!: string;
  @IsNumber() @Min(0) localDailyAllowance!: number;
  @IsNumber() @Min(0) outstationExtraAllowance!: number;
  @IsNumber() @Min(0) perKmRate!: number;
  @IsArray() @IsString({ each: true }) approverRoles!: string[];
  @IsDateString() effectiveFrom!: string;
}

export class ReviewExpenseDto {
  @IsIn(['APPROVE','REJECT']) decision!: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
