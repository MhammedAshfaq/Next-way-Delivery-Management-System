process.env.DATABASE_URL ??= 'postgresql://nextway:test@127.0.0.1:5432/nextway';
process.env.JWT_ACCESS_SECRET ??= 'test-only-jwt-signing-secret-do-not-use-outside-tests';
