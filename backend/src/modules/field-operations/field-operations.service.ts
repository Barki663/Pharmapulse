import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CheckInDto, CheckOutDto, ResubmitDailyReportDto, ReviewDailyReportDto, SaveDailyPlanDto } from './field-operations.dto';

@Injectable()
export class FieldOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  private requireFieldRole(p: any) {
    if (!p?.companyId || !['MR', 'ASM', 'RSM'].includes(p.role)) throw new ForbiddenException('Field employee access required');
  }

  private async context(p: any) {
    this.requireFieldRole(p);
    const membership = await this.prisma.membership.findFirst({
      where: { companyId: p.companyId, userId: p.userId, status: 'ACTIVE' },
      include: { company: { select: { timezone: true } }, user: { include: { employeeProfile: true } } },
    });
    const person = membership?.user.employeeProfile;
    if (!person) throw new ForbiddenException('Active employee profile required');
    const assignment = await this.prisma.employeeAssignment.findFirst({
      where: { companyId: p.companyId, personId: person.id, endsAt: null },
      orderBy: { startsAt: 'desc' },
    });
    if (!assignment) throw new ForbiddenException('An active territory/area assignment is required');
    return { companyId: p.companyId as string, person, assignment, timezone: membership.company.timezone || 'Asia/Karachi' };
  }

  private dateKeyFor(date: Date, timezone: string): string {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const value = (type: string) => parts.find(x => x.type === type)?.value;
    return `${value('year')}-${value('month')}-${value('day')}`;
  }

  private dateKey(timezone: string): string { return this.dateKeyFor(new Date(), timezone); }

  private eventTime(offline: boolean | undefined, recordedAt: string | undefined): Date {
    if (offline && !recordedAt) throw new BadRequestException('Offline sync must include the original event timestamp');
    const event = offline && recordedAt ? new Date(recordedAt) : new Date();
    if (Number.isNaN(event.getTime())) throw new BadRequestException('Invalid event timestamp');
    if (event.getTime() > Date.now() + 5 * 60 * 1000) throw new BadRequestException('Event timestamp cannot be in the future');
    if (event.getTime() < Date.now() - 30 * 24 * 60 * 60 * 1000) throw new BadRequestException('Offline event is older than the allowed 30-day sync window');
    return event;
  }

  private dateValue(key: string): Date { return new Date(`${key}T00:00:00.000Z`); }

  private localMidnightUtc(key: string, timezone: string): Date {
    const targetWall = Date.parse(`${key}T00:00:00.000Z`);
    let candidate = targetWall;
    for (let i = 0; i < 3; i++) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(candidate));
      const get = (type: string) => Number(parts.find(x => x.type === type)?.value ?? 0);
      const representedWall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
      candidate += targetWall - representedWall;
    }
    return new Date(candidate);
  }

  private localDayRange(key: string, timezone: string) {
    const next = new Date(`${key}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const nextKey = next.toISOString().slice(0, 10);
    return { gte: this.localMidnightUtc(key, timezone), lt: this.localMidnightUtc(nextKey, timezone) };
  }

  // Records without a selfie reference are kept but flagged for manager review until selfie capture ships.
  private verification(offline?: boolean, accuracy?: number, selfieKey?: string) {
    return offline || !selfieKey || (accuracy !== undefined && accuracy > 100) ? 'PENDING_REVIEW' as const : 'VERIFIED' as const;
  }

  async today(p: any) {
    const ctx = await this.context(p);
    const key = this.dateKey(ctx.timezone);
    const workDate = this.dateValue(key);
    const dayRange = this.localDayRange(key, ctx.timezone);
    const [attendance, plan, report, visits] = await Promise.all([
      this.prisma.attendance.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } }),
      this.prisma.dailyPlan.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } }),
      this.prisma.dailyReport.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } }),
      this.prisma.doctorVisit.findMany({ where: { companyId: ctx.companyId, personId: ctx.person.id, visitedAt: dayRange }, include: { doctor: { select: { doctorCode: true, fullName: true, specialty: true } } }, orderBy: { visitedAt: 'desc' } }),
    ]);
    return { workDate: this.dateKey(ctx.timezone), attendance, plan, report, visits };
  }

  async checkIn(p: any, dto: CheckInDto) {
    const ctx = await this.context(p);
    const selfieKey = dto.selfieObjectKey?.trim() || undefined;
    if (dto.clientMutationId) {
      const prior = await this.prisma.attendance.findFirst({ where: { checkInClientMutationId: dto.clientMutationId, companyId: ctx.companyId } });
      if (prior) return prior;
    }
    const eventAt = this.eventTime(dto.offlineSync, dto.recordedAt);
    const workDate = this.dateValue(this.dateKeyFor(eventAt, ctx.timezone));
    const existing = await this.prisma.attendance.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } });
    if (existing) throw new ConflictException(existing.checkOutAt ? 'Attendance is already completed for today' : 'You are already checked in');
    const verificationStatus = this.verification(dto.offlineSync, dto.accuracyMeters, selfieKey);
    return this.prisma.$transaction(async tx => {
      const attendance = await tx.attendance.create({ data: {
        companyId: ctx.companyId, personId: ctx.person.id, territoryId: ctx.assignment.territoryId,
        workDate, checkInAt: eventAt, checkInLatitude: dto.latitude, checkInLongitude: dto.longitude,
        checkInAccuracyMeters: dto.accuracyMeters, checkInSelfieKey: selfieKey,
        checkInClientMutationId: dto.clientMutationId, verificationStatus,
        status: verificationStatus === 'VERIFIED' ? 'CHECKED_IN' : 'REVIEW_REQUIRED',
      } });
      await tx.auditEvent.create({ data: { companyId: ctx.companyId, actorUserId: p.userId, action: 'FIELD_CHECK_IN', resource: 'Attendance', resourceId: attendance.id, metadata: { verificationStatus, offlineSync: !!dto.offlineSync } } });
      return attendance;
    });
  }

  async checkOut(p: any, dto: CheckOutDto) {
    const ctx = await this.context(p);
    const selfieKey = dto.selfieObjectKey?.trim() || undefined;
    if (dto.clientMutationId) {
      const prior = await this.prisma.attendance.findFirst({ where: { checkOutClientMutationId: dto.clientMutationId, companyId: ctx.companyId } });
      if (prior) return prior;
    }
    const eventAt = this.eventTime(dto.offlineSync, dto.recordedAt);
    const key = this.dateKeyFor(eventAt, ctx.timezone);
    const workDate = this.dateValue(key);
    const dayRange = this.localDayRange(key, ctx.timezone);
    const attendance = await this.prisma.attendance.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } });
    if (!attendance) throw new NotFoundException('No check-in found for today');
    if (attendance.checkOutAt) throw new ConflictException('You have already checked out');
    const verificationStatus = this.verification(dto.offlineSync, dto.accuracyMeters, selfieKey);
    const result = await this.prisma.$transaction(async tx => {
      const updated = await tx.attendance.update({ where: { id: attendance.id }, data: {
        checkOutAt: eventAt, checkOutLatitude: dto.latitude, checkOutLongitude: dto.longitude,
        checkOutAccuracyMeters: dto.accuracyMeters, checkOutSelfieKey: selfieKey,
        checkOutClientMutationId: dto.clientMutationId,
        verificationStatus: attendance.verificationStatus === 'PENDING_REVIEW' || verificationStatus === 'PENDING_REVIEW' ? 'PENDING_REVIEW' : 'VERIFIED',
        status: attendance.verificationStatus === 'PENDING_REVIEW' || verificationStatus === 'PENDING_REVIEW' ? 'REVIEW_REQUIRED' : 'CHECKED_OUT',
      } });
      const [plan, visits, doctorCount] = await Promise.all([
        tx.dailyPlan.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } }),
        tx.doctorVisit.findMany({ where: { companyId: ctx.companyId, personId: ctx.person.id, visitedAt: dayRange }, include: { doctor: { select: { doctorCode: true, fullName: true, specialty: true } } }, orderBy: { visitedAt: 'asc' } }),
        tx.doctor.count({ where: { companyId: ctx.companyId, assignments: { some: { personId: ctx.person.id, endsAt: null } } } }),
      ]);
      const reportData = {
        attendance: { checkInAt: updated.checkInAt, checkOutAt: updated.checkOutAt, verificationStatus: updated.verificationStatus },
        plan: plan ? { plannedDoctorIds: plan.plannedDoctorIds, plannedChemistCount: plan.plannedChemistCount, plannedNewDoctorCount: plan.plannedNewDoctorCount, routeNotes: plan.routeNotes } : null,
        fieldActivity: { doctorVisits: visits.length, completedDoctorVisits: visits.filter(v => v.status === 'COMPLETED').length, visits: visits.map(v => ({ doctorCode: v.doctor.doctorCode, doctorName: v.doctor.fullName, specialty: v.doctor.specialty, visitedAt: v.visitedAt, summary: v.summary, verificationStatus: v.verificationStatus })) },
        doctorCoverage: { assignedDoctors: doctorCount, visitedDoctors: new Set(visits.map(v => v.doctorId)).size },
        planCompliance: { plannedDoctorVisits: plan?.plannedDoctorIds.length ?? 0, completedDoctorVisits: visits.filter(v => v.status === 'COMPLETED').length },
        generatedAt: new Date().toISOString(),
      };
      const report = await tx.dailyReport.upsert({
        where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } },
        create: { companyId: ctx.companyId, personId: ctx.person.id, workDate, attendanceId: updated.id, reportData, status: p.role === 'MR' ? 'PENDING_ASM' : p.role === 'ASM' ? 'PENDING_RSM' : 'PENDING_ADMIN' },
        update: { attendanceId: updated.id, reportData, generatedAt: new Date(), submittedAt: new Date(), status: p.role === 'MR' ? 'PENDING_ASM' : p.role === 'ASM' ? 'PENDING_RSM' : 'PENDING_ADMIN' },
      });
      await tx.auditEvent.create({ data: { companyId: ctx.companyId, actorUserId: p.userId, action: 'FIELD_CHECK_OUT_DAR_GENERATED', resource: 'DailyReport', resourceId: report.id, metadata: { verificationStatus: updated.verificationStatus } } });
      return { attendance: updated, dailyReport: report };
    });
    return result;
  }

  async savePlan(p: any, dto: SaveDailyPlanDto) {
    const ctx = await this.context(p);
    const workDate = this.dateValue(this.dateKey(ctx.timezone));
    const ids = [...new Set(dto.plannedDoctorIds)];
    const assignmentScope: any = { companyId: ctx.companyId, endsAt: null };
    if (p.role === 'MR') assignmentScope.personId = ctx.person.id;
    if (p.role === 'ASM') assignmentScope.area = { managerUserId: p.userId };
    if (p.role === 'RSM') assignmentScope.region = { managerUserId: p.userId };
    const count = await this.prisma.doctor.count({ where: { companyId: ctx.companyId, id: { in: ids }, isActive: true, assignments: { some: assignmentScope } } });
    if (count !== ids.length) throw new BadRequestException('One or more selected doctors are outside your active company assignment scope');
    const existing = await this.prisma.dailyPlan.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } });
    if (existing?.status === 'SUBMITTED') throw new ConflictException('Submitted daily plan cannot be edited');
    return this.prisma.dailyPlan.upsert({
      where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } },
      create: { companyId: ctx.companyId, personId: ctx.person.id, territoryId: ctx.assignment.territoryId, workDate, plannedDoctorIds: ids, plannedChemistCount: dto.plannedChemistCount ?? 0, plannedNewDoctorCount: dto.plannedNewDoctorCount ?? 0, routeNotes: dto.routeNotes?.trim(), status: dto.submit ? 'SUBMITTED' : 'DRAFT', submittedAt: dto.submit ? new Date() : undefined },
      update: { plannedDoctorIds: ids, plannedChemistCount: dto.plannedChemistCount ?? 0, plannedNewDoctorCount: dto.plannedNewDoctorCount ?? 0, routeNotes: dto.routeNotes?.trim(), status: dto.submit ? 'SUBMITTED' : 'DRAFT', submittedAt: dto.submit ? new Date() : null },
    });
  }

  async report(p: any, date?: string) {
    const ctx = await this.context(p);
    const key = date ?? this.dateKey(ctx.timezone);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new BadRequestException('Date must use YYYY-MM-DD');
    const workDate = this.dateValue(key);
    const report = await this.prisma.dailyReport.findFirst({ where: { companyId: ctx.companyId, personId: ctx.person.id, workDate } });
    if (!report) throw new NotFoundException('Daily activity report is not available yet');
    return report;
  }

  async listReports(p: any, date?: string) {
    if (!p?.companyId || !['MR', 'ASM', 'RSM', 'COMPANY_ADMIN'].includes(p.role)) throw new ForbiddenException('Company access required');
    const company = await this.prisma.company.findUnique({ where: { id: p.companyId }, select: { timezone: true } });
    if (!company) throw new NotFoundException('Company not found');
    const key = date ?? this.dateKey(company.timezone || 'Asia/Karachi');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new BadRequestException('Date must use YYYY-MM-DD');
    const workDate = this.dateValue(key);
    const where: any = { companyId: p.companyId, workDate };
    if (p.role === 'MR') where.person = { userId: p.userId };
    if (p.role === 'ASM') where.person = { assignments: { some: { companyId: p.companyId, endsAt: null, area: { managerUserId: p.userId } } } };
    if (p.role === 'RSM') where.person = { assignments: { some: { companyId: p.companyId, endsAt: null, region: { managerUserId: p.userId } } } };
    return this.prisma.dailyReport.findMany({ where, include: {
      person: { include: { user: { select: { fullName: true } }, assignments: { where: { companyId: p.companyId, endsAt: null }, include: { region: true, area: true, territory: true } } } },
      reviews: { orderBy: { createdAt: 'asc' }, include: { reviewer: { select: { fullName: true } } } },
    }, orderBy: [{ submittedAt: 'desc' }] });
  }

  async reviewReport(p: any, reportId: string, dto: ReviewDailyReportDto) {
    if (!p?.companyId || !['ASM', 'RSM', 'COMPANY_ADMIN'].includes(p.role)) throw new ForbiddenException('Management review access required');
    const report = await this.prisma.dailyReport.findFirst({ where: { id: reportId, companyId: p.companyId }, include: { person: { include: { user: { include: { memberships: { where: { companyId: p.companyId, status: 'ACTIVE' } } } }, assignments: { where: { companyId: p.companyId, endsAt: null }, include: { area: true, region: true } } } } } });
    if (!report) throw new NotFoundException('Daily report not found');
    if (dto.decision === 'APPROVED') {
      if (p.role === 'ASM' && report.status !== 'PENDING_ASM') throw new ConflictException('This report is not awaiting ASM review');
      if (p.role === 'RSM' && report.status !== 'PENDING_RSM') throw new ConflictException('This report is not awaiting RSM review');
      if (p.role === 'COMPANY_ADMIN' && report.status !== 'PENDING_ADMIN') throw new ConflictException('This report is not awaiting Company Admin review');
    }
    if (dto.decision === 'REJECTED') {
      const expected = p.role === 'ASM' ? 'PENDING_ASM' : p.role === 'RSM' ? 'PENDING_RSM' : 'PENDING_ADMIN';
      if (report.status !== expected) throw new ConflictException('This report is not awaiting your review');
    }
    if (p.role === 'ASM') {
      const belongs = report.person.assignments.some(a => a.area?.managerUserId === p.userId);
      const employeeRole = report.person.user.memberships[0]?.role;
      if (!belongs || employeeRole !== 'MR') throw new ForbiddenException('ASM can review only MR reports in their assigned area');
    }
    if (p.role === 'RSM') {
      const belongs = report.person.assignments.some(a => a.region?.managerUserId === p.userId);
      const employeeRole = report.person.user.memberships[0]?.role;
      if (!belongs || !employeeRole || !['MR', 'ASM'].includes(employeeRole)) throw new ForbiddenException('Report is outside your regional responsibility');
    }
    const nextStatus = dto.decision === 'REJECTED' ? 'REJECTED' : report.status === 'PENDING_ASM' ? 'PENDING_RSM' : report.status === 'PENDING_RSM' ? 'PENDING_ADMIN' : 'APPROVED';
    return this.prisma.$transaction(async tx => {
      const updated = await tx.dailyReport.update({ where: { id: report.id }, data: { status: nextStatus } });
      await tx.dailyReportReview.create({ data: { companyId: p.companyId, dailyReportId: report.id, reviewerUserId: p.userId, decision: dto.decision, note: dto.note?.trim() } });
      await tx.auditEvent.create({ data: { companyId: p.companyId, actorUserId: p.userId, action: `DAR_${dto.decision}`, resource: 'DailyReport', resourceId: report.id, metadata: { from: report.status, to: nextStatus } } });
      return updated;
    });
  }

  async resubmitReport(p: any, dto: ResubmitDailyReportDto) {
    const ctx = await this.context(p);
    const key = dto.workDate ? dto.workDate.slice(0, 10) : this.dateKey(ctx.timezone);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new BadRequestException('workDate must use YYYY-MM-DD');
    const workDate = this.dateValue(key);
    const report = await this.prisma.dailyReport.findUnique({ where: { companyId_personId_workDate: { companyId: ctx.companyId, personId: ctx.person.id, workDate } } });
    if (!report || report.status !== 'REJECTED') throw new ConflictException('Only a rejected report can be resubmitted');
    if (!dto.additionalNotes?.trim() && !dto.tomorrowPlan?.trim()) throw new BadRequestException('Add a correction or tomorrow plan before resubmitting');
    const data = report.reportData as Record<string, any>;
    const updatedData = { ...data, employeeUpdates: { additionalNotes: dto.additionalNotes?.trim() ?? null, tomorrowPlan: dto.tomorrowPlan?.trim() ?? null, updatedAt: new Date().toISOString() } };
    const nextStatus = p.role === 'MR' ? 'PENDING_ASM' : p.role === 'ASM' ? 'PENDING_RSM' : 'PENDING_ADMIN';
    return this.prisma.dailyReport.update({ where: { id: report.id }, data: { reportData: updatedData, status: nextStatus, submittedAt: new Date() } });
  }

}
