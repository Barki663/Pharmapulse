import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { CompaniesModule } from './companies/companies.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { DoctorsModule } from './doctors/doctors.module';
import { FieldOperationsModule } from './field-operations/field-operations.module';
import { ExpensesModule } from './expenses/expenses.module';

@Module({ imports: [DatabaseModule, HealthModule, CompaniesModule, AuthModule, DoctorsModule, FieldOperationsModule, ExpensesModule] })
export class AppModule {}
