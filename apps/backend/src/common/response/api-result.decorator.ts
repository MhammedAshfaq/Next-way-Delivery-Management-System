import { applyDecorators, HttpCode, HttpStatus, SetMetadata, Type } from '@nestjs/common';
import {
  ApiDefaultResponse,
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ErrorResponse } from './api-response';

export const RESPONSE_MESSAGE = 'response_message';

interface ApiResultOptions {
  message: string;
  /** Defaults to 200, including for POST. Use CREATED when a resource is created. */
  status?: HttpStatus;
  /** Shape of `data`. Omit it when the endpoint returns no data. */
  type?: Type<unknown>;
  isArray?: boolean;
}

/** Sets the status code, message, and OpenAPI schema of a handler's success response. */
export function ApiResult({
  message,
  status = HttpStatus.OK,
  type,
  isArray = false,
}: ApiResultOptions): MethodDecorator {
  return applyDecorators(
    HttpCode(status),
    SetMetadata(RESPONSE_MESSAGE, message),
    ...(type ? [ApiExtraModels(type)] : []),
    ApiResponse({
      status,
      description: message,
      schema: {
        type: 'object',
        required: ['success', 'status', 'message', 'data', 'error'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          status: { type: 'integer', example: status },
          message: { type: 'string', example: message },
          data: dataSchema(type, isArray),
          error: { type: 'null', example: null },
        },
      },
    }),
    ApiDefaultResponse({ description: 'The request failed.', type: ErrorResponse }),
  );
}

function dataSchema(type: Type<unknown> | undefined, isArray: boolean) {
  if (!type) {
    return { type: 'null', example: null };
  }
  const reference = { $ref: getSchemaPath(type) };
  return isArray ? { type: 'array', items: reference } : reference;
}
