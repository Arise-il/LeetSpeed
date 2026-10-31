import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET is missing');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: ['HS256'],
    });
  }

  validate(payload: unknown) {
    if (!payload || typeof payload !== 'object') return false;
    const claims = payload as Record<string, unknown>;
    if (
      claims.type !== 'access' ||
      typeof claims.sub !== 'number' ||
      !Number.isSafeInteger(claims.sub) ||
      claims.sub <= 0 ||
      typeof claims.email !== 'string' ||
      !claims.email ||
      typeof claims.exp !== 'number' ||
      !Number.isSafeInteger(claims.exp) ||
      claims.exp <= 0
    ) {
      // A Passport failure lets a combined guard try the next strategy.
      // Throwing would stop that chain, including when signing keys coincide.
      return false;
    }

    return {
      userId: claims.sub,
      email: claims.email,
    };
  }
}
