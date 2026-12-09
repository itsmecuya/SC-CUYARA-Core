import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addAccount,
  calculateReconnectBackoffMs,
  createInitialRuntimeState,
  deleteAccountSession,
  exportSanitizedLogs,
  isAccountConfirmedOnline,
  requestPairingCode,
  runAccountHealthWatchdogTick,
  sanitizeLogMessage,
  startAccount,
  stopAccount,
  stopAllAccounts,
  updateAccountConfig,
} from './runtimeManager';
import { isValidPinFormat, verifySecurityPin } from './persistence';

test('accounts provision strictly isolated directories and independent lifecycles', () => {
  let state = createInitialRuntimeState();
  const r1 = addAccount(state, { label: 'Primary Desk', id: 'acc_alpha' });
  state = r1.state;
  const r2 = addAccount(state, { label: 'Support Ops', id: 'acc_beta' });
  state = r2.state;

  assert.notEqual(r1.account.storagePaths.authDir, r2.account.storagePaths.authDir);
  assert.notEqual(r1.account.storagePaths.sessionDir, r2.account.storagePaths.sessionDir);
  assert.notEqual(r1.account.storagePaths.dbDir, r2.account.storagePaths.dbDir);

  state = startAccount(state, 'acc_alpha');
  const alpha = state.accounts.find((a) => a.id === 'acc_alpha')!;
  const beta = state.accounts.find((a) => a.id === 'acc_beta')!;

  assert.equal(alpha.state, 'V2_SOURCE_PENDING');
  assert.equal(beta.state, 'STOPPED');
  assert.equal(isAccountConfirmedOnline(alpha), false);
});

test('duplicate start is blocked for an already active account', () => {
  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Primary', id: 'acc_1' }).state;
  state = startAccount(state, 'acc_1');
  state = startAccount(state, 'acc_1');

  const acc = state.accounts.find((a) => a.id === 'acc_1')!;
  assert.equal(acc.bootCount, 1);
  assert.match(state.logs[0].message, /Duplicate initialization blocked/);
});

test('deleteAccountSession clears only target account and keeps other accounts active', () => {
  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Alpha', id: 'acc_a' }).state;
  state = addAccount(state, { label: 'Beta', id: 'acc_b' }).state;
  state = startAccount(state, 'acc_a');
  state = startAccount(state, 'acc_b');
  state = requestPairingCode(state, 'acc_a', '+62 812-3456-7890', 5000);

  state = deleteAccountSession(state, 'acc_a');

  const a = state.accounts.find((x) => x.id === 'acc_a')!;
  const b = state.accounts.find((x) => x.id === 'acc_b')!;

  assert.equal(a.state, 'QR_REQUIRED');
  assert.equal(a.requiresQrPairing, true);
  assert.equal(a.qrPayload, null);
  assert.equal(a.pairingCode, null);
  assert.equal(a.sessionPresent, false);

  // Beta remains completely unaffected
  assert.equal(b.state, 'V2_SOURCE_PENDING');
  assert.notEqual(b.qrPayload, null);

  state = stopAccount(state, 'acc_b');
  assert.equal(state.accounts.find((x) => x.id === 'acc_b')!.state, 'STOPPED');
});

test('requestPairingCode validates phone number and labels test-double mode', () => {
  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Pairing Test', id: 'acc_pair' }).state;

  assert.throws(() => requestPairingCode(state, 'acc_pair', '12345'), /minimum 8 digits/);

  state = requestPairingCode(state, 'acc_pair', '+62 812-0000-8899', 9000);
  const acc = state.accounts.find((a) => a.id === 'acc_pair')!;
  assert.match(acc.pairingCode ?? '', /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.match(state.logs[0].message, /\[TEST DOUBLE\]/);
});

test('backoff calculation, health watchdog, and stopAllAccounts work reliably', () => {
  assert.equal(calculateReconnectBackoffMs(0), 2000);
  assert.equal(calculateReconnectBackoffMs(2), 8000);
  assert.equal(calculateReconnectBackoffMs(10), 60000);

  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Node A', id: 'acc_na' }).state;
  state = addAccount(state, { label: 'Node B', id: 'acc_nb' }).state;
  state = updateAccountConfig(state, 'acc_na', { maxReconnectAttempts: 2, selfMode: true, prefix: '!' }, true);
  assert.equal(state.accounts[0].config.selfMode, true);
  assert.equal(state.accounts[0].config.prefix, '!');

  // Simulate error state and run watchdog
  state = {
    ...state,
    accounts: state.accounts.map((a) =>
      a.id === 'acc_na' ? { ...a, state: 'ERROR', reconnectAttempts: 1 } : a
    ),
  };
  state = runAccountHealthWatchdogTick(state, 12000, { v2SourceAvailable: false });
  assert.equal(state.accounts.find((a) => a.id === 'acc_na')!.reconnectAttempts, 2);

  state = stopAllAccounts(state);
  assert.equal(
    state.accounts.every((a) => a.state === 'STOPPED'),
    true
  );
});

test('log sanitizer and sanitized log exporter redact sensitive credentials', () => {
  const dirty = 'auth_info=secret_noise_blob noiseKey="abc123xyz" token=topsecret99';
  const clean = sanitizeLogMessage(dirty);
  assert.equal(clean.includes('secret_noise_blob'), false);
  assert.equal(clean.includes('abc123xyz'), false);
  assert.equal(clean.includes('topsecret99'), false);
  assert.match(clean, /\[REDACTED\]/);

  const exportedTxt = exportSanitizedLogs(
    [{ id: '1', timestampMs: 1700000000000, accountId: 'acc_1', severity: 'INFO', message: dirty }],
    'txt'
  );
  assert.equal(exportedTxt.includes('secret_noise_blob'), false);
  assert.match(exportedTxt, /\[REDACTED\]/);

  const exportedJson = exportSanitizedLogs(
    [{ id: '1', timestampMs: 1700000000000, accountId: null, severity: 'WARN', message: dirty }],
    'json'
  );
  const parsed = JSON.parse(exportedJson) as Array<{ accountId: string; message: string }>;
  assert.equal(parsed[0].accountId, 'SYSTEM');
  assert.equal(parsed[0].message.includes('topsecret99'), false);
});

test('PIN lock format validation and verification enforce strict matching', () => {
  assert.equal(isValidPinFormat('1234'), true);
  assert.equal(isValidPinFormat('123456'), true);
  assert.equal(isValidPinFormat('12'), false);
  assert.equal(isValidPinFormat('12ab'), false);

  assert.equal(
    verifySecurityPin({ pinLockEnabled: true, pinCode: '2580', biometricPreferred: false }, '2580'),
    true
  );
  assert.equal(
    verifySecurityPin({ pinLockEnabled: true, pinCode: '2580', biometricPreferred: false }, '0000'),
    false
  );
});
