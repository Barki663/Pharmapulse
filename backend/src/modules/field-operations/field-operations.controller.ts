import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CheckInDto, CheckOutDto, ResubmitDailyReportDto, ReviewDailyReportDto, SaveDailyPlanDto } from './field-operations.dto';
import { FieldOperationsService } from './field-operations.service';

@UseGuards(JwtAuthGuard)
@Controller('company/field')
export class FieldOperationsController {
  constructor(private readonly field: FieldOperationsService) {}
  @Get('today') today(@Req() req: any) { return this.field.today(req.user); }
  @Post('attendance/check-in') checkIn(@Req() req: any, @Body() dto: CheckInDto) { return this.field.checkIn(req.user, dto); }
  @Post('attendance/check-out') checkOut(@Req() req: any, @Body() dto: CheckOutDto) { return this.field.checkOut(req.user, dto); }
  @Post('daily-plan') savePlan(@Req() req: any, @Body() dto: SaveDailyPlanDto) { return this.field.savePlan(req.user, dto); }
  @Get('daily-report') report(@Req() req: any, @Query('date') date?: string) { return this.field.report(req.user, date); }
  @Get('daily-reports') reports(@Req() req: any, @Query('date') date?: string) { return this.field.listReports(req.user, date); }
  @Post('daily-reports/:id/review') review(@Req() req: any, @Param('id') id: string, @Body() dto: ReviewDailyReportDto) { return this.field.reviewReport(req.user, id, dto); }
  @Post('daily-report/resubmit') resubmit(@Req() req: any, @Body() dto: ResubmitDailyReportDto) { return this.field.resubmitReport(req.user, dto); }
}
