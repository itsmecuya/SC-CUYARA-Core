import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRestoredSessionBackup,
  BACKUP_FORMAT_ID,
  createEncryptedSessionBackup,
  decryptSessionBackup,
  validateBackupPassphrase,
} from './sessionBackup';
import { addAccount, createInitialRuntimeState, startAccount } from './runtimeManager';
import type { AccessControlRule, ScheduledTask, V2PluginDeclaration } from './types';

test('validateBackupPassphrase enforces minimum 8 characters', () => {
  assert.notEqual(validateBackupPassphrase(''), null);
  assert.notEqual(validateBackupPassphrase('1234567'), null);
  assert.equal(validateBackupPassphrase('cuyara-aman-2026'), null);
});

test('encrypted session backup encrypts with passphrase, rejects wrong passphrase, and restores cleanly', async () => {
  let runtime = createInitialRuntimeState();
  runtime = addAccount(runtime, {
    id: 'acc_main',
    label: 'Main Device',
    phoneNumberHint: '+62 812-1111-2222',
    config: { prefix: '!', selfMode: true },
  }).state;
  runtime = startAccount(runtime, 'acc_main', { v2SourceAvailable: false });
  runtime = {
    ...runtime,
    accounts: runtime.accounts.map((a) =>
      a.id === 'acc_main' ? { ...a, sessionPresent: true, requiresQrPairing: false } : a
    ),
  };

  const accessRules: AccessControlRule[] = [
    {
      jid: '6280000000001@s.whatsapp.net',
      displayName: 'Owner',
      accessLevel: 'OWNER',
      isOwner: true,
      isPartner: false,
    },
  ];
  const tasks: ScheduledTask[] = [];
  const plugins: V2PluginDeclaration[] = [
    {
      name: 'ping',
      category: 'tools',
      accessLevel: 'USER',
      isOwner: false,
      isPartner: false,
      enabled: true,
    },
  ];

  const passphrase = 'PassphraseRahasia#99';
  const envelope = await createEncryptedSessionBackup({
    passphrase,
    accounts: runtime.accounts,
    scope: 'ALL_ACCOUNTS',
    accessRules,
    tasks,
    plugins,
    nowMs: 1700000000000,
  });

  assert.equal(envelope.format, BACKUP_FORMAT_ID);
  assert.equal(envelope.cipher, 'AES-256-GCM');
  assert.equal(envelope.kdf, 'PBKDF2-SHA256');
  assert.equal(envelope.accountCount, 1);

  const serialized = JSON.stringify(envelope);
  // Plaintext sensitive labels/secrets must never appear in ciphertext envelope
  assert.equal(serialized.includes('Main Device'), false);
  assert.equal(serialized.includes(passphrase), false);

  // Wrong passphrase MUST fail decryption
  await assert.rejects(
    () => decryptSessionBackup(serialized, 'WrongPassphrase123'),
    /Passphrase salah/
  );

  // Tampered ciphertext MUST fail authentication tag verification
  const tampered = {
    ...envelope,
    ciphertextB64:
      envelope.ciphertextB64.slice(0, -4) +
      (envelope.ciphertextB64.endsWith('AAAA') ? 'BBBB' : 'AAAA'),
  };
  await assert.rejects(
    () => decryptSessionBackup(tampered, passphrase),
    /Passphrase salah/
  );

  // Correct passphrase restores full payload cleanly
  const decrypted = await decryptSessionBackup(serialized, passphrase);
  assert.equal(decrypted.accounts.length, 1);
  assert.equal(decrypted.accounts[0].id, 'acc_main');
  assert.equal(decrypted.accounts[0].label, 'Main Device');
  assert.equal(decrypted.accounts[0].sessionPresent, true);
  assert.equal(decrypted.accounts[0].config.prefix, '!');
  assert.equal(decrypted.accounts[0].state, 'STOPPED');
  assert.equal(decrypted.accounts[0].activeSocketId, null);
  assert.equal(decrypted.accessRules?.length, 1);
  assert.equal(decrypted.plugins?.[0].enabled, true);
});

test('applyRestoredSessionBackup supports MERGE and REPLACE modes without losing existing accounts on MERGE', async () => {
  let state1 = createInitialRuntimeState();
  state1 = addAccount(state1, { id: 'acc_backup', label: 'Backed Up Account' }).state;

  const envelope = await createEncryptedSessionBackup({
    passphrase: 'backup-key-8888',
    accounts: state1.accounts,
    scope: 'SINGLE_ACCOUNT',
    targetAccountId: 'acc_backup',
  });
  const payload = await decryptSessionBackup(envelope, 'backup-key-8888');

  let currentState = createInitialRuntimeState();
  currentState = addAccount(currentState, { id: 'acc_local', label: 'Existing Local Account' }).state;

  const merged = applyRestoredSessionBackup(
    {
      accounts: currentState.accounts,
      accessRules: [],
      tasks: [],
      plugins: [],
    },
    payload,
    'MERGE'
  );

  assert.equal(merged.accounts.length, 2);
  assert.equal(merged.addedAccountCount, 1);
  assert.equal(merged.accounts.some((a) => a.id === 'acc_local'), true);
  assert.equal(merged.accounts.some((a) => a.id === 'acc_backup'), true);

  const replaced = applyRestoredSessionBackup(
    {
      accounts: currentState.accounts,
      accessRules: [],
      tasks: [],
      plugins: [],
    },
    payload,
    'REPLACE'
  );

  assert.equal(replaced.accounts.length, 1);
  assert.equal(replaced.accounts[0].id, 'acc_backup');
});
