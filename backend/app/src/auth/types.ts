import type { Request } from 'express';

export type AuthenticatedRequest = Request & {
    user: { id: number, elor: string };
};