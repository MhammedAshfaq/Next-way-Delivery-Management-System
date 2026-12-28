import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(HttpLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = process.hrtime.bigint();
    const routePath = request.route?.path;
    const endpoint =
      typeof routePath === 'string'
        ? `${request.baseUrl.replace(/\/$/, '')}/${routePath.replace(/^\/+/, '')}`
        : 'unmatched';
    let logged = false;

    const logRequest = (aborted = false): void => {
      if (logged) {
        return;
      }
      logged = true;

      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const abortSuffix = aborted ? ' aborted' : '';
      this.logger.log(
        `${request.method} ${endpoint} ${response.statusCode} ${durationMs.toFixed(1)}ms${abortSuffix}`,
      );
    };

    response.once('finish', () => logRequest());
    response.once('close', () => {
      if (!response.writableFinished) {
        logRequest(true);
      }
    });

    return next.handle();
  }
}
