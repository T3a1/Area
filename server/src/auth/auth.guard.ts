import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service.js';
import type { RequestWithUser } from './current-user.js';
import { IS_PUBLIC, isPublicPath } from './public.js';

/** Global guard: every route needs a live session unless it is public. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (isPublic || isPublicPath(request.path)) return true;

    const token = bearerToken(request.headers.authorization);
    const user = token ? await this.auth.authenticate(token) : null;
    if (!user) throw new UnauthorizedException();
    request.user = user;
    return true;
  }
}

export function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{1,200})$/.exec(header ?? '');
  return match ? match[1] : null;
}
