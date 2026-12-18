import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DoctorsController } from './doctors.controller';
import { DoctorsService } from './doctors.service';

@Module({ controllers: [DoctorsController], providers: [DoctorsService, JwtAuthGuard] })
export class DoctorsModule {}
