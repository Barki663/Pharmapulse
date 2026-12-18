import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

export class CreateRegionDto {
  @IsString() @Length(2, 100) name!: string;
  @IsOptional() @IsString() @MaxLength(30) code?: string;
}
export class CreateAreaDto {
  @IsUUID() regionId!: string;
  @IsString() @Length(2, 100) name!: string;
  @IsOptional() @IsString() @MaxLength(30) code?: string;
}
export class CreateTerritoryDto {
  @IsUUID() areaId!: string;
  @IsString() @Length(2, 100) name!: string;
  @IsOptional() @IsString() @MaxLength(30) code?: string;
}
