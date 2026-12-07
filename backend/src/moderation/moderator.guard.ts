import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

@Injectable()
export class ModeratorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const role = request.user?.role;

    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw new ForbiddenException(
        'Moderator access required',
      );
    }

    return true;
  }
}