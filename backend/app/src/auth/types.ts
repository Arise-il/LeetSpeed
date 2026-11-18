import type { Request } from 'express';
import type { User } from '../generated/prisma/client.js';


export type AuthenticatedRequest = Request & {
    user: { id: number, elor: string };
};

export type GoogleAuthenticatedRequest = Request & {
    user: User;
};