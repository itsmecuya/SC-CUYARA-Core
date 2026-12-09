import test from 'node:test';
import assert from 'node:assert/strict';
import { addAccount, createInitialRuntimeState } from './runtimeManager';
import { DEFAULT_WATCHDOG_CONFIG, evaluateWatchdogRecovery } from './watchdog';
import {
  buildBroadcastQueuePlan,
  calculateJitterDelaySec,
  createBroadcastTemplate,
  DEFAULT_ANTI_BAN_THROTTLE,
  normalizeRecipientJidList,
} from './broadcast';
import { createAutoResponderRule, evaluateAutoResponderMatch } from './autoResponder';

test('watchdog pauses retries offline and triggers auto-recovery when network returns', () => {
  let runtime = createInitialRuntimeState();
  runtime = addAccount(runtime, { id: 'acc_wd', label: 'Watchdog Node' }).state;
  runtime = {
    ...runtime,
    accounts: runtime.accounts.map((a) =>
      a.id === 'acc_wd' ? { ...a, state: 'ERROR', reconnectAttempts: 1 } : a
    ),
  };

  const offlineRes = evaluateWatchdogRecovery({
    runtime,
    watchdog: DEFAULT_WATCHDOG_CONFIG,
    prevNetwork: 'ONLINE_WIFI',
    nextNetwork: 'OFFLINE',
    nowMs: 1000,
  });
  assert.equal(offlineRes.recoveredAccountIds.length, 0);
  assert.match(offlineRes.summary, /OFFLINE/);

  const recoveredRes = evaluateWatchdogRecovery({
    runtime: offlineRes.state,
    watchdog: DEFAULT_WATCHDOG_CONFIG,
    prevNetwork: 'OFFLINE',
    nextNetwork: 'ONLINE_CELLULAR',
    nowMs: 2000,
  });
  assert.deepEqual(recoveredRes.recoveredAccountIds, ['acc_wd']);
  assert.equal(recoveredRes.state.accounts[0].reconnectAttempts, 2);
  assert.match(recoveredRes.summary, /Auto-Recovery/);
});

test('broadcast queue plans jitter delays, account rotation, rate cap spacing, and media attachment', () => {
  let runtime = createInitialRuntimeState();
  runtime = addAccount(runtime, { id: 'acc_1', label: 'Node Satu' }).state;
  runtime = addAccount(runtime, { id: 'acc_2', label: 'Node Dua' }).state;

  const recipients = normalizeRecipientJidList('+62 812-1111-2222, 6281233334444@s.whatsapp.net, 123');
  assert.deepEqual(recipients, ['6281211112222@s.whatsapp.net', '6281233334444@s.whatsapp.net']);

  const jitter = calculateJitterDelaySec(3, 8, 0.5);
  assert.equal(jitter >= 3 && jitter <= 8, true);

  const tpl = createBroadcastTemplate({
    name: 'Promo Foto',
    messageText: 'Halo dari {akun}',
    media: {
      kind: 'IMAGE',
      fileName: 'promo.png',
      mimeType: 'image/png',
      sizeBytes: 12000,
      sourceUrl: 'https://example.com/promo.png',
    },
  });

  const plan = buildBroadcastQueuePlan({
    recipients,
    messageTemplate: tpl.messageText,
    media: tpl.media,
    accounts: runtime.accounts,
    primaryAccountId: 'acc_1',
    throttle: { ...DEFAULT_ANTI_BAN_THROTTLE, minDelaySec: 4, maxDelaySec: 6, rotateAccounts: true },
    randomFn: () => 0,
  });

  assert.equal(plan.items.length, 2);
  assert.equal(plan.items[0].assignedAccountId, 'acc_1');
  assert.equal(plan.items[1].assignedAccountId, 'acc_2');
  assert.equal(plan.items[1].delayBeforeSendSec, 4);
  assert.equal(plan.items[0].media?.fileName, 'promo.png');
  assert.equal(plan.estimatedTotalSec, 4);
});

test('auto-responder matches keyword/regex without AI, carries media, and enforces anti-loop cooldown', () => {
  const tracker = new Map<string, number>();
  const rule = createAutoResponderRule({
    name: 'Katalog Video',
    accountId: 'ALL',
    matchMode: 'REGEX',
    pattern: '^(harga|katalog)$',
    replyText: 'Halo {pengirim}, ini katalog {akun}!',
    media: {
      kind: 'VIDEO',
      fileName: 'demo.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 512000,
      sourceUrl: 'https://example.com/demo.mp4',
    },
    cooldownSeconds: 20,
    ignoreGroups: true,
  });

  const groupIgnored = evaluateAutoResponderMatch({
    rules: [rule],
    account: null,
    accountId: 'acc_1',
    senderJid: '120363000001@g.us',
    incomingText: 'harga',
    nowMs: 10_000,
    cooldownTracker: tracker,
  });
  assert.equal(groupIgnored.matched, false);
  assert.equal(groupIgnored.blockedByGroupPolicy, true);

  const firstHit = evaluateAutoResponderMatch({
    rules: [rule],
    account: null,
    accountId: 'acc_1',
    senderJid: '6281200001111@s.whatsapp.net',
    incomingText: 'Katalog',
    nowMs: 10_000,
    cooldownTracker: tracker,
  });
  assert.equal(firstHit.matched, true);
  assert.equal(firstHit.media?.kind, 'VIDEO');
  assert.match(firstHit.resolvedReply, /6281200001111/);

  const loopBlocked = evaluateAutoResponderMatch({
    rules: [rule],
    account: null,
    accountId: 'acc_1',
    senderJid: '6281200001111@s.whatsapp.net',
    incomingText: 'harga',
    nowMs: 15_000,
    cooldownTracker: tracker,
  });
  assert.equal(loopBlocked.matched, false);
  assert.equal(loopBlocked.blockedByCooldown, true);
  assert.equal(loopBlocked.cooldownRemainingSec, 15);
});
