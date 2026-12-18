import { Module } from '@nestjs/common';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TerritoriesService } from './territories.service';

@Module({ controllers: [CompaniesController], providers: [CompaniesService, TerritoriesService, JwtAuthGuard], exports: [CompaniesService] })
export class CompaniesModule {}
