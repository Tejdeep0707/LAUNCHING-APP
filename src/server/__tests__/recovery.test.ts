import { describe, expect, it } from 'vitest';
import { recoveryProof, verifyProof, recoveryLifetime } from '@/server/recovery';
describe('Password recovery authorization', () => {
  const now = Date.UTC(2026, 1, 1);
  const until = now + recoveryLifetime * 1000;
  const proof = recoveryProof('fixture', 'test', until);
  it('allows the original session inside the window', () => {
    expect(verifyProof(proof, 'fixture', 'test', now)).toBe(true);
  });
  it('rejects an expired or different session', () => {
    expect(verifyProof(proof, 'fixture', 'test', until)).toBe(false);
    expect(verifyProof(proof, 'different', 'test', now)).toBe(false);
  });
  it('rejects altered deadlines, malformed data and missing configuration', () => {
    expect(
      verifyProof(proof.replace(String(until), String(until - 1)), 'fixture', 'test', now),
    ).toBe(false);
    expect(verifyProof('invalid', 'fixture', 'test', now)).toBe(false);
    expect(verifyProof(proof, 'fixture', '', now)).toBe(false);
  });
});
