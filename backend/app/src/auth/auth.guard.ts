import {
    Injectable,
    CanActivate,
    ExecutionContext,
} from '@nestjs/common';
import { TokenService } from './token.service.js';
import { AuthenticatedRequest } from './types.js';

@Injectable()
export class AuthGuard implements CanActivate {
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

        request.user =
            await this.tokenService.verifyAccessToken(token);

        return true;
    }
}