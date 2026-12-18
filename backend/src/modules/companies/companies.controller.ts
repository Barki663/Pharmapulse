import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CompaniesService } from './companies.service';
import { SubmitCompanyApplicationDto, ApproveCompanyApplicationDto, RejectCompanyApplicationDto } from './company-registration.dto';
import { CreateEmployeeDto, TransferEmployeeDto } from './employee.dto';
import { TerritoriesService } from './territories.service';
import { CreateAreaDto, CreateRegionDto, CreateTerritoryDto } from './territory.dto';

@Controller()
export class CompaniesController {
  constructor(private readonly companies: CompaniesService, private readonly territories: TerritoriesService) {}

  @Post('company-applications') submit(@Body() dto: SubmitCompanyApplicationDto) {
    return this.companies.submitApplication(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('super-admin/company-applications') applications(@Req() req: any, @Query('status') status?: string) {
    return this.companies.listApplications(req.user, status);
  }

  @UseGuards(JwtAuthGuard)
  @Post('super-admin/company-applications/:id/approve') approve(@Req() req: any, @Param('id') id: string, @Body() dto: ApproveCompanyApplicationDto) {
    return this.companies.approveApplication(req.user, id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('super-admin/company-applications/:id/reject') reject(@Req() req: any, @Param('id') id: string, @Body() dto: RejectCompanyApplicationDto) {
    return this.companies.rejectApplication(req.user, id, dto.reviewNotes);
  }


  @UseGuards(JwtAuthGuard)
  @Post('company/regions') createRegion(@Req() req: any, @Body() dto: CreateRegionDto) { return this.territories.createRegion(req.user, dto); }

  @UseGuards(JwtAuthGuard)
  @Post('company/areas') createArea(@Req() req: any, @Body() dto: CreateAreaDto) { return this.territories.createArea(req.user, dto); }

  @UseGuards(JwtAuthGuard)
  @Post('company/territories') createTerritory(@Req() req: any, @Body() dto: CreateTerritoryDto) { return this.territories.createTerritory(req.user, dto); }

  @UseGuards(JwtAuthGuard)
  @Get('company/territory-structure') territoryStructure(@Req() req: any) { return this.territories.list(req.user); }

  @UseGuards(JwtAuthGuard)
  @Post('company/regions/:id/active') setRegionActive(@Req() req: any, @Param('id') id: string, @Body('isActive') isActive: boolean) { return this.territories.setActive(req.user, 'region', id, isActive); }

  @UseGuards(JwtAuthGuard)
  @Post('company/areas/:id/active') setAreaActive(@Req() req: any, @Param('id') id: string, @Body('isActive') isActive: boolean) { return this.territories.setActive(req.user, 'area', id, isActive); }

  @UseGuards(JwtAuthGuard)
  @Post('company/territories/:id/active') setTerritoryActive(@Req() req: any, @Param('id') id: string, @Body('isActive') isActive: boolean) { return this.territories.setActive(req.user, 'territory', id, isActive); }

  @UseGuards(JwtAuthGuard)
  @Post('company/employees') createEmployee(@Req() req: any, @Body() dto: CreateEmployeeDto) {
    return this.companies.createEmployee(req.user, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('company/employees') listEmployees(@Req() req: any) {
    return this.companies.listEmployees(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('company/employees/:userId/deactivate') deactivate(@Req() req: any, @Param('userId') userId: string) {
    return this.companies.deactivateEmployee(req.user, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('company/employees/:userId/transfer') transfer(@Req() req: any, @Param('userId') userId: string, @Body() dto: TransferEmployeeDto) {
    return this.companies.transferEmployee(req.user, userId, dto);
  }
}
