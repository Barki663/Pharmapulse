import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class SubmitCompanyApplicationDto {
  @IsString() @Length(2, 160) legalName!: string;
  @IsString() @Length(2, 120) displayName!: string;
  @IsEmail() email!: string;
  @IsOptional() @IsString() @Length(6, 32) phone?: string;
  @IsOptional() @IsString() @Length(2, 80) registrationNo?: string;
  @IsOptional() @IsString() @Length(2, 100) contactPerson?: string;
}

export class ApproveCompanyApplicationDto {
  @IsString() @Length(2, 100) adminName!: string;
  @IsEmail() adminEmail!: string;
  @IsOptional() @IsString() @Length(6, 32) adminPhone?: string;
  @IsOptional() @IsString() @Length(12, 128) temporaryPassword?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90) trialDays?: number;
  @IsOptional() @IsString() @Length(0, 500) reviewNotes?: string;
}

export class RejectCompanyApplicationDto {
  @IsOptional() @IsString() @Length(0, 500) reviewNotes?: string;
}
