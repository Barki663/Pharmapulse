import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { verifyToken } from './token.util';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization as string | undefined;
    const secret = process.env.JWT_SECRET;
    if (!secret || !header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    const claims = verifyToken(header.slice(7), secret);
    if (!claims) throw new UnauthorizedException('Invalid or expired token');

    const user = await this.prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, isActive: true, platformRole: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is unavailable');

    if (claims.platformRole) {
      if (user.platformRole !== claims.platformRole) throw new ForbiddenException('Platform role has changed');
    } else {
      if (!claims.companyId) throw new UnauthorizedException('Company context is missing');
      const membership = await this.prisma.membership.findFirst({
        where: {
          userId: user.id,
          companyId: claims.companyId,
          status: 'ACTIVE',
          company: { status: 'ACTIVE' },
        },
        select: { role: true },
      });
      if (!membership) throw new ForbiddenException('Company access is no longer active');
      if (membership.role !== claims.role) throw new ForbiddenException('Your company role has changed');
    }

    // Tenant and role context comes only from verified token claims plus current DB membership.
    request.user = { userId: user.id, companyId: claims.companyId, role: claims.role, platformRole: claims.platformRole };
    return true;
  }
}
