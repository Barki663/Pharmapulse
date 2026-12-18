import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateDoctorDto, CreateDoctorVisitDto } from './doctor.dto';

@Injectable()
export class DoctorsService {
  constructor(private readonly prisma: PrismaService) {}

  private companyId(p: any): string {
    if (!p?.companyId || !['COMPANY_ADMIN', 'RSM', 'ASM', 'MR'].includes(p.role)) throw new ForbiddenException('Company membership required');
    return p.companyId;
  }
  private async currentPerson(companyId: string, userId: string) {
    const membership = await this.prisma.membership.findFirst({ where: { companyId, userId, status: 'ACTIVE' }, include: { user: { include: { employeeProfile: true } } } });
    if (!membership?.user.employeeProfile) throw new ForbiddenException('Active employee profile required');
    return membership.user.employeeProfile;
  }
  private async canSeeDoctor(p: any, companyId: string, doctorId: string) {
    const doctor = await this.prisma.doctor.findFirst({ where: { id: doctorId, companyId, isActive: true } });
    if (!doctor) throw new NotFoundException('Doctor not found');
    if (p.role === 'COMPANY_ADMIN') return doctor;
    const where: any = { companyId, doctorId, endsAt: null };
    if (p.role === 'MR') where.person = { userId: p.userId };
    if (p.role === 'ASM') where.area = { managerUserId: p.userId };
    if (p.role === 'RSM') where.region = { managerUserId: p.userId };
    const assignment = await this.prisma.doctorAssignment.findFirst({ where });
    if (!assignment) throw new ForbiddenException('Doctor is outside your assigned scope');
    return doctor;
  }

  async create(p: any, dto: CreateDoctorDto) {
    const companyId = this.companyId(p);
    if (!['COMPANY_ADMIN', 'MR'].includes(p.role)) throw new ForbiddenException('Only Company Admin or assigned MR can add a doctor');
    let target: any;
    if (p.role === 'COMPANY_ADMIN') {
      if (!dto.assignedPersonId) throw new BadRequestException('Company Admin must assign a new doctor to an active MR');
      target = await this.prisma.employeeProfile.findFirst({ where: { id: dto.assignedPersonId, user: { memberships: { some: { companyId, status: 'ACTIVE', role: 'MR' } } } } });
      if (!target) throw new NotFoundException('Active MR not found in this company');
    } else {
      if (dto.assignedPersonId) throw new ForbiddenException('Only Company Admin can assign a doctor to another employee');
      target = await this.currentPerson(companyId, p.userId);
    }
    const currentAssignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId, personId: target.id, endsAt: null }, orderBy: { startsAt: 'desc' } });
    if (!currentAssignment?.territoryId) throw new BadRequestException('The assigned MR must have an active territory assignment');
    const normalizedName = dto.fullName.trim();
    const duplicate = await this.prisma.doctor.findFirst({ where: { companyId, isActive: true, fullName: { equals: normalizedName, mode: 'insensitive' }, specialty: { equals: dto.specialty.trim(), mode: 'insensitive' } } });
    return this.prisma.$transaction(async tx => {
      const sequence = await tx.company.update({ where: { id: companyId }, data: { doctorSequence: { increment: 1 } }, select: { doctorSequence: true } });
      const doctorCode = `DOC${String(sequence.doctorSequence).padStart(6, '0')}`;
      const doctor = await tx.doctor.create({ data: {
        companyId, doctorCode, fullName: normalizedName, specialty: dto.specialty.trim(), clinicName: dto.clinicName?.trim(), hospitalName: dto.hospitalName?.trim(),
        address: dto.address?.trim(), city: dto.city?.trim(), phone: dto.phone?.trim(), email: dto.email?.trim(), potential: dto.potential ?? 'C',
        visitFrequency: dto.visitFrequency?.trim(), professionalNotes: dto.professionalNotes?.trim(), duplicateFlag: !!duplicate, createdByUserId: p.userId,
      } });
      await tx.doctorAssignment.create({ data: { companyId, doctorId: doctor.id, personId: target.id, regionId: currentAssignment.regionId, areaId: currentAssignment.areaId, territoryId: currentAssignment.territoryId, createdByUserId: p.userId } });
      await tx.auditEvent.create({ data: { companyId, actorUserId: p.userId, action: 'DOCTOR_CREATED', resource: 'Doctor', resourceId: doctor.id, metadata: { doctorCode, duplicateFlag: !!duplicate } } });
      return { ...doctor, duplicateWarning: duplicate ? 'A doctor with the same name and specialty already exists; review before creating another profile.' : null };
    });
  }

  async list(p: any, search?: string, potential?: string) {
    const companyId = this.companyId(p);
    const where: any = { companyId, isActive: true };
    if (search?.trim()) where.OR = [ { fullName: { contains: search.trim(), mode: 'insensitive' } }, { doctorCode: { contains: search.trim(), mode: 'insensitive' } }, { clinicName: { contains: search.trim(), mode: 'insensitive' } }, { specialty: { contains: search.trim(), mode: 'insensitive' } } ];
    if (potential && ['A', 'B', 'C'].includes(potential)) where.potential = potential;
    if (p.role !== 'COMPANY_ADMIN') {
      const scope: any = { companyId, endsAt: null };
      if (p.role === 'MR') scope.person = { userId: p.userId };
      if (p.role === 'ASM') scope.area = { managerUserId: p.userId };
      if (p.role === 'RSM') scope.region = { managerUserId: p.userId };
      where.assignments = { some: scope };
    }
    return this.prisma.doctor.findMany({ where, include: { assignments: { where: { endsAt: null }, include: { person: { include: { user: { select: { fullName: true } } } }, territory: true } }, _count: { select: { visits: true } } }, orderBy: { fullName: 'asc' } });
  }

  async reassign(p: any, doctorId: string, personId: string) {
    const companyId = this.companyId(p);
    if (p.role !== 'COMPANY_ADMIN') throw new ForbiddenException('Company Admin access required');
    await this.canSeeDoctor(p, companyId, doctorId);
    const target = await this.prisma.employeeProfile.findFirst({ where: { id: personId, user: { memberships: { some: { companyId, role: 'MR', status: 'ACTIVE' } } } } });
    if (!target) throw new NotFoundException('Active MR not found in this company');
    const assignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId, personId, endsAt: null }, orderBy: { startsAt: 'desc' } });
    if (!assignment?.territoryId) throw new BadRequestException('MR must have an active territory assignment');
    return this.prisma.$transaction(async tx => {
      await tx.doctorAssignment.updateMany({ where: { companyId, doctorId, endsAt: null }, data: { endsAt: new Date() } });
      const result = await tx.doctorAssignment.create({ data: { companyId, doctorId, personId, regionId: assignment.regionId, areaId: assignment.areaId, territoryId: assignment.territoryId, createdByUserId: p.userId } });
      await tx.auditEvent.create({ data: { companyId, actorUserId: p.userId, action: 'DOCTOR_REASSIGNED', resource: 'Doctor', resourceId: doctorId, metadata: { newPersonId: personId } } });
      return result;
    });
  }

  async history(p: any, doctorId: string) {
    const companyId = this.companyId(p); await this.canSeeDoctor(p, companyId, doctorId);
    return this.prisma.doctorAssignment.findMany({ where: { companyId, doctorId }, include: { person: { include: { user: { select: { fullName: true } } } }, territory: true }, orderBy: { startsAt: 'desc' } });
  }

  async addVisit(p: any, doctorId: string, dto: CreateDoctorVisitDto) {
    const companyId = this.companyId(p); const doctor = await this.canSeeDoctor(p, companyId, doctorId);
    const person = await this.currentPerson(companyId, p.userId);
    if (p.role === 'COMPANY_ADMIN') throw new ForbiddenException('Doctor visits must be recorded by the responsible field employee');
    const assignment = await this.prisma.doctorAssignment.findFirst({ where: { companyId, doctorId, personId: person.id, endsAt: null } });
    if (!assignment) throw new ForbiddenException('Only the currently assigned MR can record this doctor visit');
    if (dto.offlineSync && (!dto.visitedAt || !dto.clientMutationId)) throw new BadRequestException('Offline visits must include the original visit timestamp and a client mutation ID');
    if (dto.visitedAt) {
      const visitTime = new Date(dto.visitedAt);
      if (Number.isNaN(visitTime.getTime()) || visitTime.getTime() > Date.now() + 5 * 60 * 1000 || visitTime.getTime() < Date.now() - 30 * 24 * 60 * 60 * 1000) throw new BadRequestException('Visit timestamp is outside the allowed 30-day window');
    }
    if (dto.clientMutationId) {
      const prior = await this.prisma.doctorVisit.findFirst({ where: { companyId, clientMutationId: dto.clientMutationId } });
      if (prior) return prior;
    }
    const verificationStatus = dto.offlineSync || (dto.accuracyMeters !== undefined && dto.accuracyMeters > 100) ? 'PENDING_REVIEW' : 'VERIFIED';
    return this.prisma.doctorVisit.create({ data: {
      companyId, doctorId: doctor.id, personId: person.id, territoryId: assignment.territoryId,
      visitedAt: dto.visitedAt ? new Date(dto.visitedAt) : new Date(), durationMinutes: dto.durationMinutes,
      summary: dto.summary?.trim(), nextVisitAt: dto.nextVisitAt ? new Date(dto.nextVisitAt) : undefined,
      latitude: dto.latitude, longitude: dto.longitude, gpsAccuracyMeters: dto.accuracyMeters,
      clientMutationId: dto.clientMutationId, verificationStatus,
    } });
  }

  async visits(p: any, doctorId: string) {
    const companyId = this.companyId(p); await this.canSeeDoctor(p, companyId, doctorId);
    return this.prisma.doctorVisit.findMany({ where: { companyId, doctorId }, include: { person: { include: { user: { select: { fullName: true } } } } }, orderBy: { visitedAt: 'desc' } });
  }
}
