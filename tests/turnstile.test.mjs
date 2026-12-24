import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaptchaState } from '../src/lib/turnstile.js';

test('captcha state tracks token generation, expiry, error, and reset', () => {
  const s = createCaptchaState();
  assert.deepEqual(s.getStatus(), { token: '', expired: false, errored: false, ready: false });

  s.setToken('cf_tok_123');
  assert.deepEqual(s.getStatus(), { token: 'cf_tok_123', expired: false, errored: false, ready: true });

  s.markExpired();
  assert.deepEqual(s.getStatus(), { token: '', expired: true, errored: false, ready: false });

  s.setToken('cf_tok_456');
  assert.equal(s.getStatus().ready, true);

  s.markError();
  assert.deepEqual(s.getStatus(), { token: '', expired: false, errored: true, ready: false });

  s.reset();
  assert.deepEqual(s.getStatus(), { token: '', expired: false, errored: false, ready: false });
});

test('captcha state trims whitespace-only tokens and stays fail-closed', () => {
  const s = createCaptchaState();
  s.setToken('   ');
  assert.equal(s.getStatus().ready, false);
  assert.equal(s.getStatus().token, '');
});
