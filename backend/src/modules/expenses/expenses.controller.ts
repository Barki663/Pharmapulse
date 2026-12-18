import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateExpenseDto, ReviewExpenseDto, SetExpensePolicyDto } from './expenses.dto';
import { ExpensesService } from './expenses.service';

@UseGuards(JwtAuthGuard)
@Controller('company/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}
  @Post() create(@Req() req: any, @Body() dto: CreateExpenseDto) { return this.expenses.create(req.user, dto); }
  @Post(':id/resubmit') resubmit(@Req() req: any, @Param('id') id: string, @Body() dto: CreateExpenseDto) { return this.expenses.resubmit(req.user, id, dto); }
  @Get('calendar') calendar(@Req() req: any, @Query('month') month?: string) { return this.expenses.calendar(req.user, month); }
  @Get('mine') mine(@Req() req: any, @Query('month') month?: string) { return this.expenses.mine(req.user, month); }
  @Get('pending') pending(@Req() req: any) { return this.expenses.pending(req.user); }
  @Post(':id/review') review(@Req() req: any, @Param('id') id: string, @Body() dto: ReviewExpenseDto) { return this.expenses.review(req.user, id, dto); }
  @Post('policy') setPolicy(@Req() req: any, @Body() dto: SetExpensePolicyDto) { return this.expenses.setPolicy(req.user, dto); }
  @Get('summary') summary(@Req() req: any, @Query('month') month?: string) { return this.expenses.summary(req.user, month); }
}
