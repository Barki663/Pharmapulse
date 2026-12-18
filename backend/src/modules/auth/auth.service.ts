import { Injectable, UnauthorizedException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { LoginDto, ChangePasswordDto } from './auth.dto';
import { hashPassword, verifyPassword } from './password.util';
import { signToken } from './token.util';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(dto: LoginDto) {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters');
    let user: any;
    let companyId: string | undefined;
    let role = '';

    if (dto.employeeCode) {
      const assignments = await this.prisma.employeeAssignment.findMany({
        where: { employeeCode: dto.employeeCode, endsAt: null },
        include: { person: { include: { user: true } } },
        orderBy: { startsAt: 'desc' },
        take: 2,
      });
      // Active employee codes are platform-wide unique. Fail closed if bad legacy data creates ambiguity.
      if (assignments.length !== 1) throw new UnauthorizedException('Invalid login credentials');
      const assignment = assignments[0];
      const membership = await this.prisma.membership.findFirst({
        where: { userId: assignment.person.userId, companyId: assignment.companyId, status: 'ACTIVE' },
        include: { company: true },
      });
      if (!membership || membership.company.status !== 'ACTIVE') throw new ForbiddenException('Company workspace is not active');
      user = assignment.person.user;
      companyId = assignment.companyId;
      role = membership.role;
    } else {
      if (!dto.identifier) throw new BadRequestException('identifier or employeeCode is required');
      user = await this.prisma.user.findFirst({ where: { OR: [{ email: dto.identifier.toLowerCase() }, { phone: dto.identifier }] } });
      if (!user) throw new UnauthorizedException('Invalid login credentials');
      if (user.platformRole) {
        role = user.platformRole;
      } else {
        const memberships = await this.prisma.membership.findMany({
          where: { userId: user.id, status: 'ACTIVE', company: { status: 'ACTIVE' } },
          include: { company: true },
          take: 2,
        });
        if (memberships.length !== 1) throw new BadRequestException('Use employee code and company ID to select a company workspace');
        companyId = memberships[0].companyId;
        role = memberships[0].role;
      }
    }

    if (!user.isActive || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid login credentials');
    }
    const now = Math.floor(Date.now() / 1000);
    const token = signToken({ sub: user.id, companyId, role, platformRole: user.platformRole, iat: now, exp: now + 8 * 60 * 60 }, secret);
    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: 28800,
      user: { id: user.id, fullName: user.fullName, role, companyId, mustChangePassword: user.mustChangePassword },
    };
  }

  async getMe(userId: string, companyId?: string, role?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, phone: true, mustChangePassword: true, isActive: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable');
    return { ...user, companyId, role };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !verifyPassword(dto.currentPassword, user.passwordHash)) throw new UnauthorizedException('Current password is incorrect');
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('New password must differ from current password');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: hashPassword(dto.newPassword), mustChangePassword: false } });
    return { success: true, message: 'Password changed successfully' };
  }
}
