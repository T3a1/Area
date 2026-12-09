import { STATE_TTL_SECONDS, createState, verifyState } from './oauth-state.js';

describe('OAuth state', () => {
  const secret = 'test-secret';
  const state = { userId: 'user-1', service: 'github', returnTo: null };

  it('gives back what was signed', () => {
    expect(verifyState(createState(state, secret), secret)).toEqual(state);
  });

  it('never produces the same value twice', () => {
    expect(createState(state, secret)).not.toBe(createState(state, secret));
  });

  it('rejects a state signed with another key', () => {
    expect(verifyState(createState(state, 'other'), secret)).toBeNull();
  });

  it('rejects an altered payload', () => {
    const [, signature] = createState(state, secret).split('.');
    const forged = Buffer.from(
      JSON.stringify({ u: 'user-2', s: 'github', r: null, e: 9e9, n: 'x' }),
    ).toString('base64url');
    expect(verifyState(`${forged}.${signature}`, secret)).toBeNull();
  });

  it('rejects an expired state', () => {
    const now = Date.now();
    const value = createState(state, secret, now);
    const later = now + (STATE_TTL_SECONDS + 1) * 1000;
    expect(verifyState(value, secret, later)).toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', '.'])('rejects the malformed value %j', (v) => {
    expect(verifyState(v, secret)).toBeNull();
  });
});
