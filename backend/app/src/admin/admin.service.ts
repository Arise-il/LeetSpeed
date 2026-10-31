import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminSigninDto } from './dto/admin-signin.dto.js';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import {
  ADMIN_ACCESS_TTL_SECONDS,
  ADMIN_REFRESH_TTL_SECONDS,
  ADMIN_JWT_ISSUER,
  ADMIN_ACCESS_AUDIENCE,
  ADMIN_REFRESH_AUDIENCE,
  getAdminJwtSecret,
  isAdminTokenPayload,
} from './admin-auth.constants.js';

@Injectable()
export class AdminService {
  private readonly jwtSecret = getAdminJwtSecret();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  async signin(dto: AdminSigninDto) {
    // 1. Find the administrator
    const admin = await this.prisma.admin.findUnique({
      where: {
        email: dto.email.trim().toLowerCase(),
      },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 2. Verify the password
    const isPasswordValid = await argon2.verify(
      admin.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueTokens(admin.id);
    const saved = await this.prisma.admin.updateMany({
      where: { id: admin.id },
      data: { refreshTokenHash: this.hashToken(tokens.refreshToken) },
    });
    if (saved.count !== 1) {
      throw new UnauthorizedException('Administrator no longer exists');
    }
    return tokens;
  }

  async refresh(refreshToken: string) {
    if (
      typeof refreshToken !== 'string' ||
      !refreshToken ||
      refreshToken.length > 4096
    ) {
      throw new UnauthorizedException('Invalid admin refresh token');
    }

    let payload: unknown;
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.jwtSecret,
        algorithms: ['HS256'],
        issuer: ADMIN_JWT_ISSUER,
        audience: ADMIN_REFRESH_AUDIENCE,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired admin refresh token');
    }
    if (!isAdminTokenPayload(payload, 'admin-refresh')) {
      throw new UnauthorizedException('Invalid admin refresh token');
    }

    const tokens = await this.issueTokens(payload.sub);
    // Compare and replace in one SQL update: concurrent uses cannot both win.
    const rotated = await this.prisma.admin.updateMany({
      where: {
        id: payload.sub,
        refreshTokenHash: this.hashToken(refreshToken),
      },
      data: { refreshTokenHash: this.hashToken(tokens.refreshToken) },
    });
    if (rotated.count !== 1) {
      throw new UnauthorizedException(
        'Admin refresh token revoked or already used',
      );
    }
    return tokens;
  }

  private async issueTokens(adminId: number) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: adminId, type: 'admin' },
        {
          secret: this.jwtSecret,
          algorithm: 'HS256',
          issuer: ADMIN_JWT_ISSUER,
          audience: ADMIN_ACCESS_AUDIENCE,
          jwtid: randomUUID(),
          expiresIn: ADMIN_ACCESS_TTL_SECONDS,
        },
      ),
      this.jwtService.signAsync(
        { sub: adminId, type: 'admin-refresh' },
        {
          secret: this.jwtSecret,
          algorithm: 'HS256',
          issuer: ADMIN_JWT_ISSUER,
          audience: ADMIN_REFRESH_AUDIENCE,
          jwtid: randomUUID(),
          expiresIn: ADMIN_REFRESH_TTL_SECONDS,
        },
      ),
    ]);
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ADMIN_ACCESS_TTL_SECONDS,
      refreshExpiresIn: ADMIN_REFRESH_TTL_SECONDS,
    };
  }

  private hashToken(token: string): string {
    // JWTs have random jti values; persist a verifier, never the credential.
    return createHash('sha256').update(token).digest('hex');
  }

  async deleteUser(id: number) {
    try {
      const user = await this.prisma.user.delete({
        where: { id },
        select: {
          id: true,
          email: true,
        },
      });

      return {
        message: 'User deleted successfully',
        user,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found');
      }

      throw error;
    }
  }
}
