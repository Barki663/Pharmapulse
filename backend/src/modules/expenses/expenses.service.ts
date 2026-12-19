import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateExpenseDto, ReviewExpenseDto, SetExpensePolicyDto } from './expenses.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  private async context(p: any) {
    if (!p?.companyId || !['MR', 'ASM', 'RSM', 'COMPANY_ADMIN'].includes(p.role)) throw new ForbiddenException('Company expense access required');
    const membership = await this.prisma.membership.findFirst({
      where: { companyId: p.companyId, userId: p.userId, status: 'ACTIVE' },
      include: { company: { select: { timezone: true } }, user: { include: { employeeProfile: true } } },
    });
    if (!membership) throw new ForbiddenException('Active company membership required');
    if (p.role === 'COMPANY_ADMIN') return { companyId: p.companyId as string, role: p.role, userId: p.userId, timezone: membership.company.timezone || 'Asia/Karachi', person: null, assignment: null };
    const person = membership.user.employeeProfile;
    if (!person) throw new ForbiddenException('Active employee profile required');
    const assignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId: p.companyId, personId: person.id, endsAt: null }, orderBy: { startsAt: 'desc' } });
    if (!assignment) throw new ForbiddenException('Active employee assignment required');
    return { companyId: p.companyId as string, role: p.role, userId: p.userId, timezone: membership.company.timezone || 'Asia/Karachi', person, assignment };
  }

  private localDate(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const get = (t: string) => parts.find(x => x.type === t)?.value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  private dateKey(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Date must use YYYY-MM-DD');
    const d = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) throw new BadRequestException('Invalid date');
    return d;
  }
  private monthKey(date: string) {
    if (!/^\d{4}-\d{2}$/.test(date)) throw new BadRequestException('Month must use YYYY-MM');
    return date;
  }
  private currentMonth(timezone: string) { return this.localDate(new Date(), timezone).slice(0, 7); }
  private async activePolicy(companyId: string, designation: string, date: Date) {
    return this.prisma.expensePolicy.findFirst({ where: { companyId, designation: designation as any, effectiveFrom: { lte: date } }, orderBy: { effectiveFrom: 'desc' } });
  }
  private defaultApprovers(role: string): string[] {
    if (role === 'MR') return ['ASM', 'RSM', 'COMPANY_ADMIN'];
    if (role === 'ASM') return ['RSM', 'COMPANY_ADMIN'];
    if (role === 'RSM') return ['COMPANY_ADMIN'];
    throw new ForbiddenException('This role cannot submit field expenses');
  }

  async create(p: any, dto: CreateExpenseDto) {
    const ctx = await this.context(p);
    if (!ctx.person) throw new ForbiddenException('Company Admin cannot submit employee expense claims');
    const expenseDate = this.dateKey(dto.expenseDate);
    if (dto.expenseDate.slice(0, 7) !== this.currentMonth(ctx.timezone)) throw new BadRequestException('Employees may submit expenses only for dates in the current month. Previous months are locked.');
    if (dto.expenseDate > this.localDate(new Date(), ctx.timezone)) throw new BadRequestException('Future-dated expense claims are not allowed.');
    if (dto.dutyType === 'OUTSTATION' && (!dto.startStation?.trim() || !dto.endStation?.trim())) throw new BadRequestException('Outstation claims require start and end stations');
    if ((dto.kilometers ?? 0) > 0 && !dto.startStation?.trim()) throw new BadRequestException('Mileage claims require a starting station');
    const policy = await this.activePolicy(ctx.companyId, ctx.person.designation, expenseDate);
    const approvers = policy?.approverRoles?.length ? policy.approverRoles : this.defaultApprovers(ctx.person.designation);
    const activeDayClaims = { companyId: ctx.companyId, personId: ctx.person.id, expenseDate, status: { not: 'REJECTED' as const } };
    const existingForDay = await this.prisma.expense.count({ where: activeDayClaims });
    const existingOutstationAllowance = await this.prisma.expense.count({ where: { ...activeDayClaims, outstationAllowance: { gt: 0 } } });
    const localAllowance = existingForDay === 0 ? Number(policy?.localDailyAllowance ?? 0) : 0;
    const outstationAllowance = dto.dutyType === 'OUTSTATION' && existingOutstationAllowance === 0 ? Number(policy?.outstationExtraAllowance ?? 0) : 0;
    const mileageAmount = Number(dto.kilometers ?? 0) * Number(policy?.perKmRate ?? 0);
    const totalClaim = Number(dto.amount) + localAllowance + outstationAllowance + mileageAmount;
    return this.prisma.expense.create({ data: {
      companyId: ctx.companyId, personId: ctx.person.id, submittedByUserId: ctx.userId,
      expenseDate, category: dto.category as any, dutyType: dto.dutyType as any, amount: dto.amount,
      stations: dto.stations ?? [], startStation: dto.startStation?.trim(), endStation: dto.endStation?.trim(),
      kilometers: dto.kilometers, fare: dto.fare, description: dto.description?.trim(),
      localAllowance, outstationAllowance, mileageAmount, totalClaim, currentApprovalRole: approvers[0], approvalStep: 0,
    }, include: { reviews: true } });
  }

  async resubmit(p: any, id: string, dto: CreateExpenseDto) {
    const ctx = await this.context(p);
    if (!ctx.person) throw new ForbiddenException();
    const old = await this.prisma.expense.findFirst({ where: { id, companyId: ctx.companyId, personId: ctx.person.id } });
    if (!old) throw new NotFoundException('Expense not found');
    if (old.status !== 'REJECTED') throw new BadRequestException('Only rejected expenses can be resubmitted');
    const expenseDate = this.dateKey(dto.expenseDate);
    if (dto.expenseDate.slice(0, 7) !== this.currentMonth(ctx.timezone)) throw new BadRequestException('Previous months are locked');
    if (dto.expenseDate !== old.expenseDate.toISOString().slice(0, 10)) throw new BadRequestException('A rejected claim must be resubmitted for its original expense date');
    if (dto.expenseDate > this.localDate(new Date(), ctx.timezone)) throw new BadRequestException('Future-dated expense claims are not allowed.');
    const policy = await this.activePolicy(ctx.companyId, ctx.person.designation, expenseDate);
    const approvers = policy?.approverRoles?.length ? policy.approverRoles : this.defaultApprovers(ctx.person.designation);
    const otherActiveClaims = await this.prisma.expense.count({ where: { companyId: ctx.companyId, personId: ctx.person.id, expenseDate, id: { not: old.id }, status: { not: 'REJECTED' } } });
    const otherOutstationClaims = await this.prisma.expense.count({ where: { companyId: ctx.companyId, personId: ctx.person.id, expenseDate, id: { not: old.id }, status: { not: 'REJECTED' }, outstationAllowance: { gt: 0 } } });
    const localAllowance = otherActiveClaims === 0 ? Number(old.localAllowance) : 0;
    const outstationAllowance = dto.dutyType === 'OUTSTATION' && otherOutstationClaims === 0 ? Number(old.outstationAllowance || policy?.outstationExtraAllowance || 0) : 0;
    const mileageAmount = Number(dto.kilometers ?? 0) * Number(policy?.perKmRate ?? 0);
    return this.prisma.expense.update({ where: { id }, data: {
      expenseDate, category: dto.category as any, dutyType: dto.dutyType as any, amount: dto.amount,
      stations: dto.stations ?? [], startStation: dto.startStation?.trim(), endStation: dto.endStation?.trim(),
      kilometers: dto.kilometers, fare: dto.fare, description: dto.description?.trim(),
      outstationAllowance, mileageAmount, totalClaim: Number(dto.amount) + localAllowance + outstationAllowance + mileageAmount,
      status: 'PENDING', currentApprovalRole: approvers[0], approvalStep: 0, submittedAt: new Date(),
    } });
  }

  async mine(p: any, month?: string) {
    const ctx = await this.context(p);
    if (!ctx.person) throw new ForbiddenException('Employee account required');
    const m = this.monthKey(month ?? this.currentMonth(ctx.timezone));
    const [year, mon] = m.split('-').map(Number);
    return this.prisma.expense.findMany({ where: { companyId: ctx.companyId, personId: ctx.person.id, expenseDate: { gte: new Date(Date.UTC(year, mon - 1, 1)), lt: new Date(Date.UTC(year, mon, 1)) } }, include: { reviews: { orderBy: { createdAt: 'asc' } } }, orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }] });
  }

  async calendar(p: any, month?: string) {
    const ctx = await this.context(p);
    if (!ctx.person) throw new ForbiddenException('Employee account required');
    const m = this.monthKey(month ?? this.currentMonth(ctx.timezone));
    const [year, mon] = m.split('-').map(Number);
    const start = new Date(Date.UTC(year, mon - 1, 1));
    const end = new Date(Date.UTC(year, mon, 1));
    const rows = await this.prisma.expense.findMany({ where: { companyId: ctx.companyId, personId: ctx.person.id, expenseDate: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } });
    const days: any[] = [];
    const count = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    for (let day = 1; day <= count; day++) {
      const key = `${m}-${String(day).padStart(2, '0')}`;
      const entries = rows.filter(x => x.expenseDate.toISOString().slice(0, 10) === key);
      const statuses = [...new Set(entries.map(x => x.status))];
      days.push({ date: key, status: entries.length === 0 ? 'NO_ENTRY' : statuses.length === 1 ? statuses[0] : 'MIXED', entries: entries.length, total: entries.reduce((sum, x) => sum + Number(x.totalClaim), 0) });
    }
    return { month: m, days, monthlyTotal: rows.reduce((sum, x) => sum + Number(x.totalClaim), 0), locked: m !== this.currentMonth(ctx.timezone) };
  }

  async setPolicy(p: any, dto: SetExpensePolicyDto) {
    const ctx = await this.context(p);
    if (ctx.role !== 'COMPANY_ADMIN') throw new ForbiddenException('Only Company Admin can configure expense policies');
    const allowedByDesignation: Record<string, string[]> = { MR: ['ASM', 'RSM', 'COMPANY_ADMIN'], ASM: ['RSM', 'COMPANY_ADMIN'], RSM: ['COMPANY_ADMIN'] };
    const eligible = allowedByDesignation[dto.designation] ?? [];
    const allowed = dto.approverRoles.every((r, i) => eligible.includes(r) && (i === 0 || eligible.indexOf(r) > eligible.indexOf(dto.approverRoles[i - 1])));
    if (!allowed || dto.approverRoles.length === 0 || dto.approverRoles[dto.approverRoles.length - 1] !== 'COMPANY_ADMIN') throw new BadRequestException('Approval roles must follow the designation hierarchy and finish with COMPANY_ADMIN');
    const effectiveFrom = this.dateKey(dto.effectiveFrom);
    return this.prisma.expensePolicy.upsert({
      where: { companyId_designation_effectiveFrom: { companyId: ctx.companyId, designation: dto.designation as any, effectiveFrom } },
      create: { companyId: ctx.companyId, designation: dto.designation as any, localDailyAllowance: dto.localDailyAllowance, outstationExtraAllowance: dto.outstationExtraAllowance, perKmRate: dto.perKmRate, approverRoles: dto.approverRoles, effectiveFrom },
      update: { localDailyAllowance: dto.localDailyAllowance, outstationExtraAllowance: dto.outstationExtraAllowance, perKmRate: dto.perKmRate, approverRoles: dto.approverRoles },
    });
  }

  async pending(p: any) {
    const ctx = await this.context(p);
    const scope: any = { companyId: ctx.companyId, status: 'PENDING', currentApprovalRole: ctx.role };
    if (ctx.role === 'ASM') scope.person = { assignments: { some: { companyId: ctx.companyId, endsAt: null, areaId: ctx.assignment?.areaId } } };
    if (ctx.role === 'RSM') scope.person = { assignments: { some: { companyId: ctx.companyId, endsAt: null, regionId: ctx.assignment?.regionId } } };
    return this.prisma.expense.findMany({ where: scope, include: { person: { include: { user: { select: { fullName: true } } } }, reviews: { orderBy: { createdAt: 'asc' } } }, orderBy: [{ expenseDate: 'asc' }, { submittedAt: 'asc' }] });
  }

  private async canReviewScope(ctx: any, expense: any) {
    if (ctx.role === 'COMPANY_ADMIN') return true;
    const ownerAssignment = await this.prisma.employeeAssignment.findFirst({ where: { companyId: ctx.companyId, personId: expense.personId, endsAt: null }, orderBy: { startsAt: 'desc' } });
    if (!ownerAssignment) return false;
    if (ctx.role === 'ASM') return ownerAssignment.areaId === ctx.assignment?.areaId;
    if (ctx.role === 'RSM') return ownerAssignment.regionId === ctx.assignment?.regionId;
    return false;
  }

  async review(p: any, id: string, dto: ReviewExpenseDto) {
    const ctx = await this.context(p);
    const expense = await this.prisma.expense.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!expense) throw new NotFoundException('Expense not found');
    if (expense.status !== 'PENDING' || expense.currentApprovalRole !== ctx.role) throw new ForbiddenException('This expense is not awaiting your approval');
    if (!(await this.canReviewScope(ctx, expense))) throw new ForbiddenException('Expense is outside your management scope');
    const policy = await this.activePolicy(ctx.companyId, (await this.prisma.employeeProfile.findUnique({ where: { id: expense.personId } }))?.designation ?? 'MR', expense.expenseDate);
    const ownerDesignation = (await this.prisma.employeeProfile.findUnique({ where: { id: expense.personId } }))?.designation ?? 'MR';
    const approvers = policy?.approverRoles?.length ? policy.approverRoles : this.defaultApprovers(ownerDesignation);
    const nextStep = expense.approvalStep + 1;
    return this.prisma.$transaction(async tx => {
      await tx.expenseReview.create({ data: { companyId: ctx.companyId, expenseId: id, reviewerUserId: ctx.userId, reviewerRole: ctx.role, decision: dto.decision, note: dto.note, step: expense.approvalStep } });
      return tx.expense.update({ where: { id }, data: dto.decision === 'REJECT'
        ? { status: 'REJECTED', currentApprovalRole: null }
        : nextStep >= approvers.length
          ? { status: 'APPROVED', currentApprovalRole: null, approvalStep: nextStep }
          : { approvalStep: nextStep, currentApprovalRole: approvers[nextStep] }, include: { reviews: { orderBy: { createdAt: 'asc' } } } });
    });
  }

  async summary(p: any, month?: string) {
    const ctx = await this.context(p);
    if (ctx.role !== 'COMPANY_ADMIN') throw new ForbiddenException('Company Admin access required');
    const m = this.monthKey(month ?? this.currentMonth(ctx.timezone));
    const [year, mon] = m.split('-').map(Number);
    const rows = await this.prisma.expense.findMany({ where: { companyId: ctx.companyId, expenseDate: { gte: new Date(Date.UTC(year, mon - 1, 1)), lt: new Date(Date.UTC(year, mon, 1)) } }, include: { person: { include: { user: { select: { fullName: true } } } } } });
    const byStatus = (status: string) => rows.filter(x => x.status === status).reduce((s, x) => s + Number(x.totalClaim), 0);
    const byEmployee = new Map<string, any>();
    for (const r of rows) {
      const key = r.personId;
      const item = byEmployee.get(key) ?? { personId: key, employeeName: r.person.user.fullName, employeeCode: r.person.employeeCode, total: 0, pending: 0, approved: 0, rejected: 0 };
      item.total += Number(r.totalClaim); item[r.status.toLowerCase()] += Number(r.totalClaim); byEmployee.set(key, item);
    }
    return { month: m, totalClaims: rows.reduce((s, x) => s + Number(x.totalClaim), 0), pending: byStatus('PENDING'), approved: byStatus('APPROVED'), rejected: byStatus('REJECTED'), claimCount: rows.length, employees: [...byEmployee.values()] };
  }
}
