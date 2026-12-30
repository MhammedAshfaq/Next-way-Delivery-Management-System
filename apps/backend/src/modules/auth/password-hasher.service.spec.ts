import * as argon2 from 'argon2';
import { PasswordHasher } from './password-hasher.service';

describe('PasswordHasher', () => {
  it('stores Argon2id hashes and verifies passwords without storing plaintext', async () => {
    const hasher = new PasswordHasher();
    const password = 'initial-password-123';
    const hash = await hasher.hash(password);

    expect(hash).not.toContain(password);
    expect(await argon2.verify(hash, password)).toBe(true);
    expect(await hasher.verify(hash, 'incorrect-password')).toBe(false);
    expect(hash).toContain('$argon2id$');
  });
});
