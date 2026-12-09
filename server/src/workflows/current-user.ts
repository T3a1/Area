import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * The user a request runs for. Temporary contract with the auth module
 * (M05b, #61): its guard must set `request.user = { id }` on every
 * authenticated request. Until it exists, no request has a user, so every
 * workflow endpoint answers 401.
 */
export interface AuthenticatedUser {
  id: string;
}

type RequestWithUser = Request & { user?: AuthenticatedUser };

export function currentUser(request: RequestWithUser): AuthenticatedUser {
  const user = request.user;
  if (!user || typeof user.id !== 'string') {
    throw new UnauthorizedException();
  }
  return user;
}

/** Injects the authenticated user, or answers 401 if there is none. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser =>
    currentUser(context.switchToHttp().getRequest<RequestWithUser>()),
);
