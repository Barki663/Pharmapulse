import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, IsDateString, Max, MaxLength, Min } from 'class-validator';

export class CheckInDto {
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10000) accuracyMeters?: number;
  @IsOptional() @IsString() @MaxLength(500) selfieObjectKey?: string;
  @IsOptional() @IsBoolean() offlineSync?: boolean;
  @IsOptional() @IsUUID() clientMutationId?: string;
  @IsOptional() @IsDateString() recordedAt?: string;
}

export class CheckOutDto {
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10000) accuracyMeters?: number;
  @IsOptional() @IsString() @MaxLength(500) selfieObjectKey?: string;
  @IsOptional() @IsBoolean() offlineSync?: boolean;
  @IsOptional() @IsUUID() clientMutationId?: string;
  @IsOptional() @IsDateString() recordedAt?: string;
}

export class SaveDailyPlanDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID('4', { each: true }) plannedDoctorIds!: string[];
  @IsOptional() @IsInt() @Min(0) @Max(200) plannedChemistCount?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) plannedNewDoctorCount?: number;
  @IsOptional() @IsString() @MaxLength(2000) routeNotes?: string;
  @IsOptional() @IsBoolean() submit?: boolean;
}

export class ReviewDailyReportDto {
  @IsIn(['APPROVED', 'REJECTED']) decision!: 'APPROVED' | 'REJECTED';
  @IsOptional() @IsString() @MaxLength(2000) note?: string;
}

export class ResubmitDailyReportDto {
  @IsOptional() @IsDateString() workDate?: string;
  @IsOptional() @IsString() @MaxLength(3000) additionalNotes?: string;
  @IsOptional() @IsString() @MaxLength(2000) tomorrowPlan?: string;
}
