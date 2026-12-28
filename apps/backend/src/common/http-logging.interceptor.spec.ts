import { CallHandler, ExecutionContext, Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { lastValueFrom, of } from 'rxjs';
import { HttpLoggingInterceptor } from './http-logging.interceptor';

describe('HttpLoggingInterceptor', () => {
  let logger: jest.SpyInstance;

  beforeEach(() => {
    logger = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs the route template, method, status, and duration without query data', async () => {
    const request = {
      method: 'GET',
      baseUrl: '/api',
      route: { path: '/users/:id' },
      originalUrl: '/api/users/user-secret?token=secret-value',
    };
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
      writableFinished: false,
    });
    const context = createHttpContext(request, response);
    const next: CallHandler = { handle: () => of('ok') };

    await lastValueFrom(new HttpLoggingInterceptor().intercept(context, next));
    response.writableFinished = true;
    response.emit('finish');
    response.emit('close');

    expect(logger).toHaveBeenCalledTimes(1);
    const message = logger.mock.calls[0][0] as string;
    expect(message).toMatch(/^GET \/api\/users\/:id 200 \d+\.\dms$/);
    expect(message).not.toContain('user-secret');
    expect(message).not.toContain('secret-value');
  });

  it('logs unmatched and aborted requests without exposing the raw URL', async () => {
    const request = {
      method: 'POST',
      baseUrl: '',
      route: undefined,
      originalUrl: '/api/auth/reset-password?token=secret-value',
    };
    const response = Object.assign(new EventEmitter(), {
      statusCode: 404,
      writableFinished: false,
    });
    const context = createHttpContext(request, response);
    const next: CallHandler = { handle: () => of('ok') };

    await lastValueFrom(new HttpLoggingInterceptor().intercept(context, next));
    response.emit('close');

    expect(logger).toHaveBeenCalledTimes(1);
    const message = logger.mock.calls[0][0] as string;
    expect(message).toMatch(/^POST unmatched 404 \d+\.\dms aborted$/);
    expect(message).not.toContain('secret-value');
  });
});

function createHttpContext(
  request: { method: string; baseUrl: string; route: { path: string } | undefined },
  response: EventEmitter & { statusCode: number; writableFinished: boolean },
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
}
