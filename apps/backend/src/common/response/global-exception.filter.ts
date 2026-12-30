import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ERROR_MESSAGES } from '../constants/messages.constants';
import { ErrorResponse, errorResponse } from './api-response';

/** Formats every failure, including guard rejections, unknown routes, and unexpected errors. */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toErrorResponse(exception);
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(body.status).json(body);
  }

  private toErrorResponse(exception: unknown): ErrorResponse {
    if (exception instanceof HttpException) {
      return fromHttpException(exception);
    }
    if (isClientHttpError(exception)) {
      return errorResponse(exception.statusCode, exception.message);
    }

    // The cause stays in the server log; clients must not see internal details.
    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );
    return errorResponse(
      HttpStatus.INTERNAL_SERVER_ERROR,
      ERROR_MESSAGES.COMMON.INTERNAL_SERVER_ERROR,
    );
  }
}

function fromHttpException(exception: HttpException): ErrorResponse {
  const status = exception.getStatus();
  const body = exception.getResponse();
  const message = typeof body === 'object' && 'message' in body ? body.message : body;
  // ValidationPipe reports its problems as an array of messages.
  if (Array.isArray(message)) {
    return errorResponse(status, ERROR_MESSAGES.COMMON.VALIDATION_FAILED, message.map(String));
  }
  return errorResponse(status, typeof message === 'string' ? message : exception.message);
}

/** Errors raised by Express middleware, such as an oversized request body. */
function isClientHttpError(
  exception: unknown,
): exception is Error & { statusCode: number } {
  return (
    exception instanceof Error &&
    'statusCode' in exception &&
    typeof exception.statusCode === 'number' &&
    exception.statusCode >= 400 &&
    exception.statusCode < 500
  );
}
