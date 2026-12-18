import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FieldOperationsController } from './field-operations.controller';
import { FieldOperationsService } from './field-operations.service';

@Module({ controllers: [FieldOperationsController], providers: [FieldOperationsService, JwtAuthGuard] })
export class FieldOperationsModule {}
