import type { Request } from 'express';
import type { User } from '../generated/prisma/client.js';

export type AuthenticatedUser = {
    id: number;
    elor: string;
    exp: number;
};

export type AuthenticatedRequest = Request & {
    user: AuthenticatedUser;
};

export type GoogleAuthenticatedRequest = Request & {
    user: User;
};

export type AuthenticationTimers = {
    warning?: ReturnType<typeof setTimeout>;
    expiration: ReturnType<typeof setTimeout>;
};