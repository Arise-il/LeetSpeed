import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Passport tries each strategy until one authenticates the access token.
// Admin-only endpoints must still use their separate authorization guard.
@Injectable()
export class UserOrAdminGuard extends AuthGuard(['jwt', 'admin-jwt']) {}
