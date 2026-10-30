import { ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ADMIN_PUBLIC_ROUTE } from './admin-public.decorator.js';

@Injectable()
export class AdminJwtGuard extends AuthGuard('admin-jwt') {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    if (this.reflector.get<boolean>(ADMIN_PUBLIC_ROUTE, context.getHandler())) {
      return true;
    }
    return super.canActivate(context);
  }
}
