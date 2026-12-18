import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateDoctorDto, CreateDoctorVisitDto, ReassignDoctorDto } from './doctor.dto';
import { DoctorsService } from './doctors.service';

@UseGuards(JwtAuthGuard)
@Controller('company/doctors')
export class DoctorsController {
  constructor(private readonly doctors: DoctorsService) {}
  @Post() create(@Req() req: any, @Body() dto: CreateDoctorDto) { return this.doctors.create(req.user, dto); }
  @Get() list(@Req() req: any, @Query('q') q?: string, @Query('potential') potential?: string) { return this.doctors.list(req.user, q, potential); }
  @Post(':id/reassign') reassign(@Req() req: any, @Param('id') id: string, @Body() dto: ReassignDoctorDto) { return this.doctors.reassign(req.user, id, dto.personId); }
  @Get(':id/assignment-history') history(@Req() req: any, @Param('id') id: string) { return this.doctors.history(req.user, id); }
  @Post(':id/visits') addVisit(@Req() req: any, @Param('id') id: string, @Body() dto: CreateDoctorVisitDto) { return this.doctors.addVisit(req.user, id, dto); }
  @Get(':id/visits') visits(@Req() req: any, @Param('id') id: string) { return this.doctors.visits(req.user, id); }
}
