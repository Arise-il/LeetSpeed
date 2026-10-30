import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import {
  ADMIN_ACCESS_AUDIENCE,
  ADMIN_JWT_ISSUER,
  getAdminJwtSecret,
  isAdminTokenPayload,
} from './admin-auth.constants.js';
import type { AdminPrincipal } from './admin-auth.constants.js';

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: getAdminJwtSecret(),
      algorithms: ['HS256'],
      issuer: ADMIN_JWT_ISSUER,
      audience: ADMIN_ACCESS_AUDIENCE,
      ignoreExpiration: false,
    });
  }

  validate(payload: unknown): AdminPrincipal {
    if (!isAdminTokenPayload(payload, 'admin')) {
      throw new UnauthorizedException('Invalid admin access token');
    }
    return { adminId: payload.sub, role: 'ADMIN' };
  }
}
