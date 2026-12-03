import {
    Injectable,
    CanActivate,
    ExecutionContext,
    HttpStatus,
} from '@nestjs/common';
import { TokenService } from './token.service.js';
import { AppException } from '../common/app.exception.js';
import { AuthenticatedRequest } from './types.js';

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(
        private readonly tokenService: TokenService,
    ) {}

    async canActivate(
        context: ExecutionContext,
    ): Promise<boolean> {
        const request = context
            .switchToHttp()
            .getRequest<AuthenticatedRequest>();

        const authorization = request.headers.authorization;

        const token = authorization?.startsWith('Bearer ')
            ? authorization.slice('Bearer '.length)
            : undefined;

        const user =
            await this.tokenService.verifyAccessToken(token);

        if (user.elor !== 'N') {
            throw new AppException(
                HttpStatus.FORBIDDEN,
                'INSUFFICIENT_PERMISSIONS',
                'Admin privileges required',
            );
        }

        request.user = user;

        return true;
    }
}