/** The only place that knows how the API is called and how its responses are shaped. */

const API_BASE_URL = '/api';
const REQUEST_TIMEOUT_MS = 20_000;
const UNREACHABLE_MESSAGE = 'The server could not be reached. Check your connection and try again.';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string;
  signal?: AbortSignal;
}

/** An error whose message is written for the user and can be shown as it is. */
export class UserFacingError extends Error {}

export class ApiError extends UserFacingError {
  constructor(
    message: string,
    /** HTTP status, or 0 when no usable API response was received. */
    readonly status: number,
    readonly details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** What the address names does not exist, so trying again cannot help. */
export class NotFoundError extends UserFacingError {}

interface ApiEnvelope {
  success: boolean;
  message: string;
  data: unknown;
  error: { details?: string[] } | null;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, accessToken, signal } = options;
  const headers = new Headers({ Accept: 'application/json' });
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  // Without a limit, a stalled connection would leave the user waiting on a spinner forever.
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    throw new ApiError(UNREACHABLE_MESSAGE, 0);
  }

  const envelope = await readEnvelope(response);
  if (!envelope) {
    // For example, the development proxy answers with an empty 500 when the backend is stopped.
    throw new ApiError(UNREACHABLE_MESSAGE, 0);
  }
  if (!response.ok || !envelope.success) {
    throw new ApiError(envelope.message, response.status, envelope.error?.details);
  }
  return envelope.data as T;
}

/**
 * Reads one record whose id comes from the address. A mistyped id is refused (400) and a deleted
 * record is gone (404), so both become a NotFoundError.
 */
export async function apiRequestById<T>(path: string, options: RequestOptions): Promise<T> {
  try {
    return await apiRequest<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
      throw new NotFoundError(error.message);
    }
    throw error;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.details.length > 0) {
    return `${error.message}: ${error.details.join(', ')}`;
  }
  return error instanceof UserFacingError
    ? error.message
    : 'Something went wrong. Please try again.';
}

async function readEnvelope(response: Response): Promise<ApiEnvelope | null> {
  try {
    const body: unknown = await response.json();
    return isEnvelope(body) ? body : null;
  } catch {
    return null;
  }
}

function isEnvelope(body: unknown): body is ApiEnvelope {
  return (
    typeof body === 'object' &&
    body !== null &&
    'success' in body &&
    typeof body.success === 'boolean' &&
    'message' in body &&
    typeof body.message === 'string'
  );
}
