import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminPrincipal } from './admin-auth.constants.js';
import { ADMIN_PUBLIC_ROUTE } from './admin-public.decorator.js';

@Injectable()
export class AdminAuthorizationGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.get<boolean>(ADMIN_PUBLIC_ROUTE, context.getHandler())) {
      return true;
    }

    // This principal is populated by AdminJwtGuard, never by the request body.
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: AdminPrincipal }>();
    if (
      user?.role !== 'ADMIN' ||
      !Number.isSafeInteger(user.adminId) ||
      user.adminId <= 0
    ) {
      throw new ForbiddenException('Administrator access required');
    }

    const admin = await this.prisma.admin.findUnique({
      where: { id: user.adminId },
      select: { id: true },
    });
    if (!admin) throw new ForbiddenException('Administrator access revoked');
    return true;
  }
}
