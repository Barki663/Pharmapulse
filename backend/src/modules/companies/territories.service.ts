import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateAreaDto, CreateRegionDto, CreateTerritoryDto } from './territory.dto';

@Injectable()
export class TerritoriesService {
  constructor(private readonly prisma: PrismaService) {}
  private companyId(p: any): string {
    if (!p?.companyId || !['COMPANY_ADMIN', 'RSM', 'ASM', 'MR'].includes(p.role)) throw new ForbiddenException('Company membership required');
    return p.companyId;
  }
  private admin(p: any) { if (p?.role !== 'COMPANY_ADMIN') throw new ForbiddenException('Company Admin access required'); }
  async createRegion(p: any, dto: CreateRegionDto) {
    this.admin(p); const companyId = this.companyId(p);
    try { return await this.prisma.region.create({ data: { companyId, name: dto.name.trim(), code: dto.code?.trim() } }); }
    catch { throw new ConflictException('Region name or code already exists in this company'); }
  }
  async createArea(p: any, dto: CreateAreaDto) {
    this.admin(p); const companyId = this.companyId(p);
    const region = await this.prisma.region.findFirst({ where: { id: dto.regionId, companyId, isActive: true } });
    if (!region) throw new NotFoundException('Active region not found in this company');
    try { return await this.prisma.area.create({ data: { companyId, regionId: region.id, name: dto.name.trim(), code: dto.code?.trim() } }); }
    catch { throw new ConflictException('Area name or code already exists in this company'); }
  }
  async createTerritory(p: any, dto: CreateTerritoryDto) {
    this.admin(p); const companyId = this.companyId(p);
    const area = await this.prisma.area.findFirst({ where: { id: dto.areaId, companyId, isActive: true }, include: { region: true } });
    if (!area || !area.region.isActive) throw new NotFoundException('Active area not found in this company');
    try { return await this.prisma.territory.create({ data: { companyId, regionId: area.regionId, areaId: area.id, name: dto.name.trim(), code: dto.code?.trim() } }); }
    catch { throw new ConflictException('Territory name or code already exists in this company'); }
  }
  async list(p: any) {
    const companyId = this.companyId(p);
    if (p.role === 'COMPANY_ADMIN') return this.prisma.region.findMany({ where: { companyId }, include: { areas: { include: { territories: true } } }, orderBy: { name: 'asc' } });
    if (p.role === 'RSM') return this.prisma.region.findMany({ where: { companyId, managerUserId: p.userId }, include: { areas: { include: { territories: true } } } });
    if (p.role === 'ASM') return this.prisma.area.findMany({ where: { companyId, managerUserId: p.userId }, include: { region: true, territories: true } });
    const assignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId, person: { userId: p.userId }, endsAt: null }, include: { territory: { include: { area: { include: { region: true } } } } } });
    return assignment?.territory ? [assignment.territory] : [];
  }
  async setActive(p: any, type: 'region'|'area'|'territory', id: string, isActive: boolean) {
    this.admin(p); const companyId = this.companyId(p);
    if (typeof isActive !== 'boolean') throw new BadRequestException('isActive must be a boolean');
    if (type === 'region') {
      const row = await this.prisma.region.findFirst({ where: { id, companyId } }); if (!row) throw new NotFoundException('Region not found');
      if (!isActive && await this.prisma.area.count({ where: { regionId: id, isActive: true } })) throw new ConflictException('Deactivate or move active areas first');
      return this.prisma.region.update({ where: { id }, data: { isActive } });
    }
    if (type === 'area') {
      const row = await this.prisma.area.findFirst({ where: { id, companyId } }); if (!row) throw new NotFoundException('Area not found');
      if (!isActive && await this.prisma.territory.count({ where: { areaId: id, isActive: true } })) throw new ConflictException('Deactivate or move active territories first');
      return this.prisma.area.update({ where: { id }, data: { isActive } });
    }
    const row = await this.prisma.territory.findFirst({ where: { id, companyId } }); if (!row) throw new NotFoundException('Territory not found');
    if (!isActive && await this.prisma.employeeAssignment.count({ where: { territoryId: id, endsAt: null } })) throw new ConflictException('Transfer employees before deactivating this territory');
    return this.prisma.territory.update({ where: { id }, data: { isActive } });
  }
}
