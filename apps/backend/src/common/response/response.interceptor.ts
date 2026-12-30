import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { map, Observable } from 'rxjs';
import { SUCCESS_MESSAGES } from '../constants/messages.constants';
import { SuccessResponse, successResponse } from './api-response';
import { RESPONSE_MESSAGE } from './api-result.decorator';

/** Wraps every successful handler result. Failures are handled by GlobalExceptionFilter. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<SuccessResponse<unknown>> {
    const message =
      this.reflector.get<string | undefined>(RESPONSE_MESSAGE, context.getHandler()) ??
      SUCCESS_MESSAGES.COMMON.DEFAULT;
    const response = context.switchToHttp().getResponse<Response>();
    return next
      .handle()
      .pipe(map((data: unknown) => successResponse(response.statusCode, message, data)));
  }
}
