import { IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, IsNumber, IsBoolean, Length, Max, MaxLength, Min } from 'class-validator';

export class CreateDoctorDto {
  @IsString() @Length(2, 120) fullName!: string;
  @IsString() @Length(2, 100) specialty!: string;
  @IsOptional() @IsString() @MaxLength(150) clinicName?: string;
  @IsOptional() @IsString() @MaxLength(150) hospitalName?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(100) city?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsIn(['A', 'B', 'C']) potential?: 'A' | 'B' | 'C';
  @IsOptional() @IsString() @MaxLength(100) visitFrequency?: string;
  @IsOptional() @IsString() @MaxLength(2000) professionalNotes?: string;
  @IsOptional() @IsUUID() assignedPersonId?: string;
}

export class ReassignDoctorDto {
  @IsUUID() personId!: string;
}

export class CreateDoctorVisitDto {
  @IsOptional() @IsDateString() visitedAt?: string;
  @IsOptional() @IsInt() @Min(1) @Max(600) durationMinutes?: number;
  @IsOptional() @IsString() @MaxLength(2000) summary?: string;
  @IsOptional() @IsDateString() nextVisitAt?: string;
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10000) accuracyMeters?: number;
  @IsOptional() @IsUUID() clientMutationId?: string;
  @IsOptional() @IsBoolean() offlineSync?: boolean;
}
