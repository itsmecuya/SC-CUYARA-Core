import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createScheduledTask,
  evaluateTaskExecution,
  isWithinQuietHours,
  resolveSchedulerTemplate,
} from './scheduler';
import { addAccount, createInitialRuntimeState, startAccount } from './runtimeManager';

test('scheduler binds tasks to a specific account, expands templates, and records history', () => {
  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Sales Desk', id: 'acc_sales' }).state;
  state = addAccount(state, { label: 'Support Desk', id: 'acc_support' }).state;
  state = startAccount(state, 'acc_support');

  const task = createScheduledTask({
    title: 'Daily Health Ping',
    accountId: 'acc_support',
    targetJid: '6281234567890@s.whatsapp.net',
    messagePayload: 'Check-in {akun} pada {hari} {tanggal} {jam}',
    intervalMinutes: 60,
  });

  assert.equal(task.accountId, 'acc_support');

  const noonMs = new Date(2026, 11, 4, 12, 30, 0).getTime();
  const evalPending = evaluateTaskExecution(task, state.accounts, noonMs);
  // Pending V2 source never fakes live WhatsApp delivery
  assert.equal(evalPending.executed, false);
  assert.match(evalPending.updatedTask.lastResultNote ?? '', /Support Desk/);
  assert.match(evalPending.updatedTask.lastResultNote ?? '', /V2 source pending/);
  assert.equal(evalPending.updatedTask.history.length, 1);
  assert.equal(evalPending.updatedTask.history[0].status, 'DRY_RUN');
  assert.match(evalPending.updatedTask.history[0].resolvedPayload ?? '', /Support Desk/);
  assert.match(evalPending.updatedTask.history[0].resolvedPayload ?? '', /04\/12\/2026 12:30/);

  const missingTask = createScheduledTask({
    title: 'Orphan Check',
    accountId: 'acc_deleted',
    targetJid: '6281234567890@s.whatsapp.net',
    messagePayload: 'Check',
    intervalMinutes: 15,
  });
  const evalMissing = evaluateTaskExecution(missingTask, state.accounts, 2000);
  assert.equal(evalMissing.executed, false);
  assert.match(evalMissing.updatedTask.lastResultNote ?? '', /no longer exists/);
  assert.equal(evalMissing.updatedTask.history[0].status, 'FAILED');
});

test('quiet hours window supports overnight wrap and skips execution cleanly', () => {
  const lateNight = new Date(2026, 11, 4, 23, 15, 0).getTime();
  const earlyMorning = new Date(2026, 11, 4, 5, 45, 0).getTime();
  const midday = new Date(2026, 11, 4, 12, 0, 0).getTime();

  assert.equal(isWithinQuietHours(lateNight, '22:00', '06:00'), true);
  assert.equal(isWithinQuietHours(earlyMorning, '22:00', '06:00'), true);
  assert.equal(isWithinQuietHours(midday, '22:00', '06:00'), false);

  let state = createInitialRuntimeState();
  state = addAccount(state, { label: 'Ops', id: 'acc_ops' }).state;
  state = startAccount(state, 'acc_ops', { v2SourceAvailable: true });

  const task = createScheduledTask({
    title: 'Night Broadcast',
    accountId: 'acc_ops',
    targetJid: '120363000@g.us',
    messagePayload: 'Ping {akun}',
    intervalMinutes: 60,
    quietHoursEnabled: true,
    quietStart: '22:00',
    quietEnd: '06:00',
  });

  const evalQuiet = evaluateTaskExecution(task, state.accounts, lateNight);
  assert.equal(evalQuiet.executed, false);
  assert.match(evalQuiet.updatedTask.lastResultNote ?? '', /quiet hours/i);
  assert.equal(evalQuiet.updatedTask.history[0].status, 'SKIPPED');

  const resolved = resolveSchedulerTemplate('Halo {akun} ({jam})', {
    accountLabel: 'Primary Ops',
    nowMs: midday,
  });
  assert.equal(resolved, 'Halo Primary Ops (12:00)');
});
