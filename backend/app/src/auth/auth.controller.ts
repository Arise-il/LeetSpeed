import {
    Body,
    Controller,
    Header,
    HttpCode,
    Post,
    Req,
    Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { SigninDto, SignupDto } from './dto/signin.dto.js';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}


    @Post('signup')
    @HttpCode(201)
    @Header('Cache-Control', 'no-store')
    async signup(
        @Body() dto: SignupDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.signup(dto);

        return {"message": "Account created successfully. Please sign in.",};
    }

    @Post('signin')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    async signin(
        @Body() dto: SigninDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const tokens = await this.authService.signin(dto);
        this.setCookies(res, tokens.accessToken, tokens.refreshToken);

        return { message: 'Signed in successfully' };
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
        this.setCookies(res, tokens.accessToken, tokens.refreshToken);

        return { message: 'Session refreshed successfully' };
    }

    @Post('logout')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    async logout(
        @Req() req: Request,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.logout(req.cookies?.refresh_token);

        res.clearCookie('access_token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
        });
        res.clearCookie('refresh_token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/auth',
        });

        return { message: 'Signed out successfully' };
    }

    private setCookies(
        res: Response,
        accessToken: string,
        refreshToken: string,
    ) {
        res.cookie('access_token', accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 10 * 60 * 1000,
            path: '/',
        });
        res.cookie('refresh_token', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 24 * 60 * 60 * 1000,
            path: '/auth',
        });
    }
}
