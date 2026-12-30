import { validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  it('accepts the required database and cryptographic configuration without SMTP', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/db',
        JWT_ACCESS_SECRET: 'a-jwt-signing-secret-with-at-least-32-bytes',
      }).DATABASE_URL,
    ).toBe('postgresql://user:password@localhost:5432/db');
  });

  it('rejects an incomplete SMTP configuration', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/db',
        JWT_ACCESS_SECRET: 'a-jwt-signing-secret-with-at-least-32-bytes',
        SMTP_USER: 'mailer',
      }),
    ).toThrow('SMTP_HOST is required');
  });

  it.each([
    [{ JWT_ACCESS_SECRET: 'replace-with-at-least-32-random-bytes' }, 'placeholder'],
    [{ TRUST_PROXY_HOPS: 'true' }, 'TRUST_PROXY_HOPS'],
    [{ NODE_ENV: 'production' }, 'WEB_APP_ORIGIN is required'],
    [{ WEB_APP_ORIGIN: 'http://app.example.com' }, 'HTTPS'],
    [{ WEB_APP_ORIGIN: 'https://app.example.com/' }, 'without a path'],
    [{ WEB_APP_ORIGIN: 'https://10.0.0.5' }, 'domain name'],
  ])('rejects unsafe configuration %#', (override, message) => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/db',
        JWT_ACCESS_SECRET: 'a-jwt-signing-secret-with-at-least-32-bytes',
        ...override,
      }),
    ).toThrow(message);
  });
});
