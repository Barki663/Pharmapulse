import {
  BadRequestException, ConflictException, ForbiddenException, Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { hashPassword } from '../auth/password.util';
import { SubmitCompanyApplicationDto, ApproveCompanyApplicationDto } from './company-registration.dto';
import { CreateEmployeeDto, TransferEmployeeDto } from './employee.dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async submitApplication(dto: SubmitCompanyApplicationDto) {
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.company.findFirst({ where: { email } });
    if (existing) throw new ConflictException('A company application already exists for this email');
    const company = await this.prisma.company.create({
      data: {
        legalName: dto.legalName,
        displayName: dto.displayName,
        email,
        phone: dto.phone,
        registrationNo: dto.registrationNo,
        status: 'PENDING',
        application: { create: { status: 'SUBMITTED', submittedData: { ...dto, email }, documentKeys: [] } },
      },
      select: { id: true, legalName: true, displayName: true, status: true, createdAt: true },
    });
    return { message: 'Company application submitted for review', company };
  }

  private requireSuperAdmin(principal: any) {
    if (principal?.platformRole !== 'SUPER_ADMIN') throw new ForbiddenException('Super Admin access required');
  }
  private requireCompanyAdmin(principal: any) {
    if (principal?.role !== 'COMPANY_ADMIN' || !principal.companyId) throw new ForbiddenException('Company Admin access required');
  }

  async listApplications(principal: any, status?: string) {
    this.requireSuperAdmin(principal);
    return this.prisma.companyApplication.findMany({
      where: status ? { status: status as any } : undefined,
      include: { company: { select: { id: true, legalName: true, displayName: true, email: true, phone: true, status: true } } },
      orderBy: { submittedAt: 'asc' },
    });
  }

  async approveApplication(principal: any, applicationId: string, dto: ApproveCompanyApplicationDto) {
    this.requireSuperAdmin(principal);
    const trialDays = dto.trialDays === undefined ? 14 : Number(dto.trialDays);
    if (!Number.isInteger(trialDays) || trialDays < 1 || trialDays > 90) throw new BadRequestException('Trial duration must be 1–90 days');
    const application = await this.prisma.companyApplication.findUnique({ where: { id: applicationId }, include: { company: true } });
    if (!application) throw new NotFoundException('Application not found');
    if (!['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(application.status)) throw new ConflictException('Application has already been decided');
    const email = dto.adminEmail.toLowerCase();
    if (await this.prisma.user.findFirst({ where: { OR: [{ email }, ...(dto.adminPhone ? [{ phone: dto.adminPhone }] : [])] } })) {
      throw new ConflictException('Company Admin email or phone is already registered');
    }
    const temporaryPassword = dto.temporaryPassword ?? randomBytes(18).toString('base64url');
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + trialDays * 24 * 60 * 60 * 1000);

    const result = await this.prisma.$transaction(async (tx) => {
      const admin = await tx.user.create({ data: {
        fullName: dto.adminName, email, phone: dto.adminPhone,
        passwordHash: hashPassword(temporaryPassword), mustChangePassword: true,
      } });
      await tx.membership.create({ data: { userId: admin.id, companyId: application.companyId, role: 'COMPANY_ADMIN', status: 'ACTIVE' } });
      await tx.company.update({ where: { id: application.companyId }, data: { status: 'ACTIVE' } });
      await tx.companyApplication.update({ where: { id: applicationId }, data: {
        status: 'APPROVED', reviewedById: principal.userId, reviewedAt: startsAt, reviewNotes: dto.reviewNotes,
      } });
      await tx.subscription.create({ data: {
        companyId: application.companyId, status: 'TRIAL', duration: 'FOURTEEN_DAY_TRIAL',
        startsAt, endsAt, amount: 0, currency: 'PKR', activatedBy: principal.userId,
      } });
      await tx.auditEvent.create({ data: { actorUserId: principal.userId, companyId: application.companyId,
        action: 'COMPANY_APPLICATION_APPROVED', resource: 'CompanyApplication', resourceId: applicationId,
        metadata: { trialDays, adminUserId: admin.id } } });
      return { companyId: application.companyId, adminUserId: admin.id, adminEmail: email, trialStartsAt: startsAt, trialEndsAt: endsAt };
    });
    // Shown once to the approving Super Admin; store only the password hash.
    return { ...result, temporaryPassword, message: 'Company activated and initial Company Admin created. Share this temporary password securely.' };
  }

  async rejectApplication(principal: any, applicationId: string, reviewNotes?: string) {
    this.requireSuperAdmin(principal);
    const application = await this.prisma.companyApplication.findUnique({ where: { id: applicationId } });
    if (!application) throw new NotFoundException('Application not found');
    if (['APPROVED', 'REJECTED'].includes(application.status)) throw new ConflictException('Application has already been decided');
    return this.prisma.$transaction(async (tx) => {
      await tx.company.update({ where: { id: application.companyId }, data: { status: 'REJECTED' } });
      const updated = await tx.companyApplication.update({ where: { id: applicationId }, data: {
        status: 'REJECTED', reviewedById: principal.userId, reviewedAt: new Date(), reviewNotes,
      } });
      await tx.auditEvent.create({ data: { actorUserId: principal.userId, companyId: application.companyId,
        action: 'COMPANY_APPLICATION_REJECTED', resource: 'CompanyApplication', resourceId: applicationId } });
      return updated;
    });
  }

  private validateEmployeeCode(role: 'RSM' | 'ASM' | 'MR', code: string) {
    const valid = role === 'MR' ? /^00\d{4}$/.test(code)
      : role === 'ASM' ? /^0\d{4}$/.test(code) : /^[1-9]\d{3}$/.test(code);
    if (!valid) throw new BadRequestException(`Invalid ${role} employee code format`);
  }

  private async validateManager(companyId: string, role: 'RSM' | 'ASM' | 'MR', managerUserId?: string) {
    if (role === 'RSM') {
      if (managerUserId) throw new BadRequestException('RSM cannot have a reporting manager');
      return;
    }
    if (!managerUserId) throw new BadRequestException(`${role} requires a reporting manager`);
    const managerMembership = await this.prisma.membership.findFirst({
      where: { userId: managerUserId, companyId, status: 'ACTIVE', company: { status: 'ACTIVE' } },
    });
    if (!managerMembership) throw new BadRequestException('Reporting manager is not active in this company');
    const expected = role === 'ASM' ? 'RSM' : 'ASM';
    if (managerMembership.role !== expected) throw new BadRequestException(`${role} must report to ${expected}`);
  }

  private async validateManagerScope(companyId: string, role: 'RSM'|'ASM'|'MR', managerUserId?: string, regionId?: string, areaId?: string, territoryId?: string) {
    if (role === 'RSM' || !managerUserId) return;
    const managerAssignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId, person: { userId: managerUserId }, endsAt: null } });
    if (!managerAssignment) throw new BadRequestException('Reporting manager has no active organizational assignment');
    if (role === 'ASM') {
      const area = await this.prisma.area.findFirst({ where: { id: areaId, companyId } });
      if (!area || managerAssignment.regionId !== area.regionId) throw new BadRequestException('ASM must report to an RSM responsible for the same region');
    } else {
      const territory = await this.prisma.territory.findFirst({ where: { id: territoryId, companyId } });
      if (!territory || managerAssignment.areaId !== territory.areaId) throw new BadRequestException('MR must report to an ASM responsible for the same area');
    }
  }

  private async validateAssignmentScope(companyId: string, role: 'RSM'|'ASM'|'MR', regionId?: string, areaId?: string, territoryId?: string) {
    if (role === 'RSM') {
      if (!regionId || areaId || territoryId) throw new BadRequestException('RSM must be assigned to one region only');
      const region = await this.prisma.region.findFirst({ where: { id: regionId, companyId, isActive: true } });
      if (!region) throw new BadRequestException('Region must be active and belong to this company');
    } else if (role === 'ASM') {
      if (!areaId || regionId || territoryId) throw new BadRequestException('ASM must be assigned to one area only');
      const area = await this.prisma.area.findFirst({ where: { id: areaId, companyId, isActive: true, region: { isActive: true } } });
      if (!area) throw new BadRequestException('Area must be active and belong to this company');
    } else {
      if (!territoryId || regionId || areaId) throw new BadRequestException('MR must be assigned to one territory only');
      if (!await this.prisma.territory.findFirst({ where: { id: territoryId, companyId, isActive: true, area: { isActive: true, region: { isActive: true } } } })) throw new BadRequestException('Territory must be active and belong to this company');
    }
  }

  async createEmployee(principal: any, dto: CreateEmployeeDto) {
    this.requireCompanyAdmin(principal);
    const companyId = principal.companyId as string;
    this.validateEmployeeCode(dto.designation, dto.employeeCode);
    await this.validateManager(companyId, dto.designation, dto.managerUserId);
    await this.validateAssignmentScope(companyId, dto.designation, dto.regionId, dto.areaId, dto.territoryId);
    if (dto.designation === 'RSM' && await this.prisma.region.findFirst({ where: { id: dto.regionId, managerUserId: { not: null } } })) throw new ConflictException('This region already has an assigned RSM');
    if (dto.designation === 'ASM' && await this.prisma.area.findFirst({ where: { id: dto.areaId, managerUserId: { not: null } } })) throw new ConflictException('This area already has an assigned ASM');
    await this.validateManagerScope(companyId, dto.designation, dto.managerUserId, dto.regionId, dto.areaId, dto.territoryId);
    const email = dto.email.toLowerCase();
    const duplicate = await this.prisma.user.findFirst({ where: { OR: [{ email }, ...(dto.phone ? [{ phone: dto.phone }] : [])] } });
    if (duplicate) throw new ConflictException('Email or phone is already registered');
    const codeInUse = await this.prisma.employeeAssignment.findFirst({ where: { employeeCode: dto.employeeCode, endsAt: null } });
    if (codeInUse) throw new ConflictException('Employee code is currently assigned; deactivate the previous employee before reuse');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { fullName: dto.fullName, email, phone: dto.phone,
        passwordHash: hashPassword(dto.temporaryPassword), mustChangePassword: true } });
      const role = dto.designation as any;
      await tx.membership.create({ data: { userId: user.id, companyId, role, status: 'ACTIVE' } });
      const profile = await tx.employeeProfile.create({ data: { userId: user.id, employeeCode: dto.employeeCode, designation: role } });
      const assignment = await tx.employeeAssignment.create({ data: {
        personId: profile.id, companyId, employeeCode: dto.employeeCode, regionId: dto.regionId, areaId: dto.areaId, territoryId: dto.territoryId,
        managerId: dto.managerUserId, startsAt: now,
      } });
      if (dto.designation === 'RSM') await tx.region.update({ where: { id: dto.regionId! }, data: { managerUserId: user.id } });
      if (dto.designation === 'ASM') await tx.area.update({ where: { id: dto.areaId! }, data: { managerUserId: user.id } });
      await tx.auditEvent.create({ data: { actorUserId: principal.userId, companyId, action: 'EMPLOYEE_CREATED',
        resource: 'Employee', resourceId: user.id, metadata: { employeeCode: dto.employeeCode, designation: role } } });
      return { id: user.id, fullName: user.fullName, email: user.email, employeeCode: dto.employeeCode,
        designation: role, assignmentId: assignment.id, mustChangePassword: true };
    });
  }

  async listEmployees(principal: any) {
    const companyId = principal.companyId as string;
    if (!companyId || !['COMPANY_ADMIN', 'RSM', 'ASM', 'MR'].includes(principal.role)) throw new ForbiddenException('Company membership required');
    let scopedUserIds: string[] | undefined;
    if (principal.role !== 'COMPANY_ADMIN') {
      const own = await this.prisma.employeeAssignment.findFirst({ where: { companyId, person: { userId: principal.userId }, endsAt: null } });
      if (!own) return [];
      const assignmentFilter: any = principal.role === 'RSM' ? { regionId: own.regionId }
        : principal.role === 'ASM' ? { areaId: own.areaId } : { person: { userId: principal.userId } };
      const assignments = await this.prisma.employeeAssignment.findMany({ where: { companyId, endsAt: null, ...assignmentFilter }, select: { person: { select: { userId: true } } } });
      scopedUserIds = assignments.map((a) => a.person.userId);
    }
    return this.prisma.membership.findMany({
      where: { companyId, role: { in: ['RSM', 'ASM', 'MR'] }, status: principal.role === 'COMPANY_ADMIN' ? { in: ['ACTIVE', 'DEACTIVATED'] } : 'ACTIVE', ...(scopedUserIds ? { userId: { in: scopedUserIds } } : {}) },
      include: { user: { select: { id: true, fullName: true, email: true, phone: true, isActive: true, employeeProfile: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deactivateEmployee(principal: any, userId: string) {
    this.requireCompanyAdmin(principal);
    const companyId = principal.companyId as string;
    const membership = await this.prisma.membership.findFirst({ where: { userId, companyId, role: { in: ['RSM', 'ASM', 'MR'] } } });
    if (!membership) throw new NotFoundException('Employee not found in this company');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.membership.update({ where: { id: membership.id }, data: { status: 'DEACTIVATED' } });
      const activeAssignment = await tx.employeeAssignment.findFirst({ where: { companyId, person: { userId }, endsAt: null } });
      if (membership.role === 'RSM' && activeAssignment?.regionId) await tx.region.updateMany({ where: { id: activeAssignment.regionId, managerUserId: userId }, data: { managerUserId: null } });
      if (membership.role === 'ASM' && activeAssignment?.areaId) await tx.area.updateMany({ where: { id: activeAssignment.areaId, managerUserId: userId }, data: { managerUserId: null } });
      await tx.employeeAssignment.updateMany({ where: { companyId, person: { userId }, endsAt: null }, data: { endsAt: now } });
      // User may have memberships elsewhere in future; only disable globally when no active memberships remain.
      const active = await tx.membership.count({ where: { userId, status: 'ACTIVE' } });
      if (active === 0) await tx.user.update({ where: { id: userId }, data: { isActive: false } });
      await tx.auditEvent.create({ data: { actorUserId: principal.userId, companyId, action: 'EMPLOYEE_DEACTIVATED', resource: 'Employee', resourceId: userId } });
      return { success: true, message: 'Employee deactivated; assignment history retained' };
    });
  }

  async transferEmployee(principal: any, userId: string, dto: TransferEmployeeDto) {
    this.requireCompanyAdmin(principal);
    const companyId = principal.companyId as string;
    const membership = await this.prisma.membership.findFirst({ where: { userId, companyId, status: 'ACTIVE', role: { in: ['RSM', 'ASM', 'MR'] } }, include: { user: { include: { employeeProfile: true } } } });
    if (!membership?.user.employeeProfile) throw new NotFoundException('Active employee not found');
    const role = membership.role as 'RSM' | 'ASM' | 'MR';
    await this.validateManager(companyId, role, dto.managerUserId);
    await this.validateAssignmentScope(companyId, role, dto.regionId, dto.areaId, dto.territoryId);
    if (role === 'RSM' && dto.regionId && await this.prisma.region.findFirst({ where: { id: dto.regionId, managerUserId: { not: userId } } })) throw new ConflictException('This region already has another RSM');
    if (role === 'ASM' && dto.areaId && await this.prisma.area.findFirst({ where: { id: dto.areaId, managerUserId: { not: userId } } })) throw new ConflictException('This area already has another ASM');
    await this.validateManagerScope(companyId, role, dto.managerUserId, dto.regionId, dto.areaId, dto.territoryId);
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.employeeAssignment.findFirst({ where: { companyId, personId: membership.user.employeeProfile!.id, endsAt: null } });
      if (!current) throw new NotFoundException('Active employee assignment not found');
      await tx.employeeAssignment.update({ where: { id: current.id }, data: { endsAt: now } });
      const next = await tx.employeeAssignment.create({ data: { personId: current.personId, companyId,
        employeeCode: current.employeeCode, regionId: dto.regionId, areaId: dto.areaId, territoryId: dto.territoryId, managerId: dto.managerUserId, startsAt: now } });
      if (role === 'RSM') {
        if (current.regionId) await tx.region.updateMany({ where: { id: current.regionId, managerUserId: userId }, data: { managerUserId: null } });
        if (dto.regionId) await tx.region.update({ where: { id: dto.regionId }, data: { managerUserId: userId } });
      }
      if (role === 'ASM') {
        if (current.areaId) await tx.area.updateMany({ where: { id: current.areaId, managerUserId: userId }, data: { managerUserId: null } });
        if (dto.areaId) await tx.area.update({ where: { id: dto.areaId }, data: { managerUserId: userId } });
      }
      await tx.auditEvent.create({ data: { actorUserId: principal.userId, companyId, action: 'EMPLOYEE_TRANSFERRED',
        resource: 'EmployeeAssignment', resourceId: next.id, metadata: { previousAssignmentId: current.id, previousTerritoryId: current.territoryId, newTerritoryId: dto.territoryId } } });
      return { success: true, assignment: next, message: 'Employee transferred; employee code and history preserved' };
    });
  }
}
