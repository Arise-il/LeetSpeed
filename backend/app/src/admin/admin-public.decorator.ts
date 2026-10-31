import { SetMetadata } from '@nestjs/common';

export const ADMIN_PUBLIC_ROUTE = 'admin:public';

// Only signin and refresh should bypass the admin access-token guards.
export const AdminPublic = (): MethodDecorator =>
  SetMetadata(ADMIN_PUBLIC_ROUTE, true);
