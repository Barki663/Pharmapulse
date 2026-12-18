import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
@Module({ controllers: [ExpensesController], providers: [ExpensesService, JwtAuthGuard] })
export class ExpensesModule {}
