import {
  Body,
  Controller,
  Header,
  HttpCode,
  Post,
  Get,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { SigninDto, SignupDto } from './dto/signin.dto.js';
import { AuthGuard } from './auth.guard.js';
// import { AdminGuard } from './admin.guard.js';
import type { AuthenticatedRequest, GoogleAuthenticatedRequest } from './types.js';
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport';
import { use } from 'passport';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }


  @Get('google')
  @UseGuards(PassportAuthGuard('google'))
  @Header('Cache-Control', 'no-store')
  async googleLogin() {
  }

  @Get('google/callback')
  @UseGuards(PassportAuthGuard('google'))
  @Header('Cache-Control', 'no-store')
  async googleCallback(
    @Req() req: GoogleAuthenticatedRequest,
    @Res() res: Response,
  ) {
    const tokens = await this.authService.createSession(req.user);

    this.setCookies(res, tokens.refreshToken);

    return res.redirect(
      303,
      `${process.env.FRONTEND_URL}/auth/google/callback`,
    );
  }
  @Post('signup')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async signup(
    @Body() dto: SignupDto,
  ) {
    await this.authService.signup(dto);
    return { "message": "Account created successfully. Please sign in.", };
  }

  @Post('signin')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async signin(
    @Body() dto: SigninDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.signin(dto);
    this.setCookies(res, tokens.refreshToken);

    return {
      message: 'Signed in successfully',
      accessToken: tokens.accessToken
    };
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.refresh(
      req.cookies?.refresh_token,
    );
    this.setCookies(res, tokens.refreshToken);

    return {
      message: 'Session refreshed successfully',
      accessToken: tokens.accessToken
    };
  }

  @UseGuards(AuthGuard)
  @Post('logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logout(
      req.cookies?.refresh_token,
      req.user.id,
    );

    res.clearCookie('access_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/',
    });
    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth',
    });

    return { message: 'Signed out successfully' };
  }

  private setCookies(
    res: Response,
    refreshToken: string,
  ) {
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });
  }
}