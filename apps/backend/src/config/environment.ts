export interface AppEnvironment extends Record<string, unknown> {
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  SMTP_FROM?: string;
  PASSWORD_RESET_URL?: string;
  TRUST_PROXY_HOPS?: string;
  WEB_APP_ORIGIN: string;
}

const LOCAL_WEB_APP_ORIGIN = 'http://localhost:5173';

export function validateEnvironment(config: Record<string, unknown>): AppEnvironment {
  const databaseUrl = readRequired(config, 'DATABASE_URL');
  const jwtSecret = readRequired(config, 'JWT_ACCESS_SECRET');

  if (Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 bytes');
  }

  if (jwtSecret.startsWith('replace-with')) {
    throw new Error('JWT_ACCESS_SECRET must not be the example placeholder');
  }

  const proxyHops = config.TRUST_PROXY_HOPS;
  if (proxyHops !== undefined && proxyHops !== '' && !/^\d$/.test(String(proxyHops))) {
    throw new Error('TRUST_PROXY_HOPS must be an integer from 0 to 9');
  }

  const smtpKeys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_FROM', 'PASSWORD_RESET_URL'] as const;
  const hasSmtpConfig = [...smtpKeys, 'SMTP_USER', 'SMTP_PASSWORD'].some(
    (key) => config[key] !== undefined && config[key] !== '',
  );
  if (hasSmtpConfig) {
    for (const key of smtpKeys) {
      readRequired(config, key);
    }
    const resetUrl = new URL(readRequired(config, 'PASSWORD_RESET_URL'));
    if (
      resetUrl.protocol !== 'https:' &&
      resetUrl.hostname !== 'localhost' &&
      resetUrl.hostname !== '127.0.0.1'
    ) {
      throw new Error('PASSWORD_RESET_URL must use HTTPS outside local development');
    }

    const port = Number(config.SMTP_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('SMTP_PORT must be a valid TCP port');
    }

    if ((config.SMTP_USER && !config.SMTP_PASSWORD) || (!config.SMTP_USER && config.SMTP_PASSWORD)) {
      throw new Error('SMTP_USER and SMTP_PASSWORD must be configured together');
    }
  }

  return { ...config, WEB_APP_ORIGIN: readWebAppOrigin(config) } as AppEnvironment;
}

/** Passkeys are bound to this address, so a wrong value would break every one of them. */
function readWebAppOrigin(config: Record<string, unknown>): string {
  if (!config.WEB_APP_ORIGIN && config.NODE_ENV !== 'production') {
    return LOCAL_WEB_APP_ORIGIN;
  }
  const value = readRequired(config, 'WEB_APP_ORIGIN');
  const { origin, protocol, hostname } = new URL(value);
  if (origin !== value) {
    throw new Error('WEB_APP_ORIGIN must be an address without a path, such as https://app.example.com');
  }
  if (protocol !== 'https:' && hostname !== 'localhost') {
    throw new Error('WEB_APP_ORIGIN must use HTTPS outside local development');
  }
  if (/^[\d.]+$|^\[/.test(hostname)) {
    throw new Error('WEB_APP_ORIGIN must use a domain name, because passkeys do not work on IP addresses');
  }
  return value;
}

function readRequired(config: Record<string, unknown>, key: string): string {
  const value = config[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${key} is required`);
  }
  return value;
}
