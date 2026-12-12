import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
}

export type RequestWithUser = Request & { user?: AuthenticatedUser };

/** Injects the authenticated user, or answers 401 if there is none. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (!user || typeof user.id !== 'string') throw new UnauthorizedException();
    return user;
  },
);
