import { SecurityCryptoService } from './security-crypto.service';

describe('SecurityCryptoService', () => {
  it('generates random tokens and hashes tokens for persistence', () => {
    const crypto = new SecurityCryptoService();
    const token = crypto.randomToken();

    expect(token).not.toBe(crypto.randomToken());
    expect(crypto.hash(token)).not.toBe(token);
    expect(crypto.hash(token)).toHaveLength(64);
  });
});
