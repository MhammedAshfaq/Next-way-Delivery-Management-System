import { HttpStatus } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';

export interface SuccessResponse<T> {
  success: true;
  status: number;
  message: string;
  data: T | null;
  error: null;
}

export class ApiErrorDetail {
  @ApiProperty({ example: 'BAD_REQUEST', description: 'Stable, machine-readable error code.' })
  code!: string;

  @ApiProperty({ type: [String], description: 'Individual problems, such as validation errors.' })
  details!: string[];
}

export class ErrorResponse {
  @ApiProperty({ enum: [false] })
  success!: false;

  @ApiProperty({ example: HttpStatus.BAD_REQUEST })
  status!: number;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;

  @ApiProperty({ type: 'null', example: null })
  data!: null;

  @ApiProperty({ type: ApiErrorDetail })
  error!: ApiErrorDetail;
}

export function successResponse<T>(
  status: number,
  message: string,
  data: T | null | undefined,
): SuccessResponse<T> {
  return { success: true, status, message, data: data ?? null, error: null };
}

export function errorResponse(
  status: number,
  message: string,
  details: string[] = [],
): ErrorResponse {
  return {
    success: false,
    status,
    message,
    data: null,
    error: { code: HttpStatus[status] ?? 'ERROR', details },
  };
}
