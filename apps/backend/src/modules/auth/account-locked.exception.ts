import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_MESSAGES } from '../../common/constants/messages.constants';

export function accountLockedException(lockedUntil: Date): HttpException {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60_000));
  return new HttpException(ERROR_MESSAGES.AUTH.ACCOUNT_LOCKED(minutes), HttpStatus.LOCKED);
}
