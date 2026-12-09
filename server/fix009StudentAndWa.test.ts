import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import {
  analyzeTextMetrics,
  calculateGpaSummary,
  computeNextFlashcardReview,
  DEFAULT_GPA_SCALE,
  evaluateScientificExpression,
  findAndReplaceText,
  formatAcademicCitation,
  transformTextUtility,
} from '../src/core/studentTools.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { CommandHandler, detectCommandAliasCollisions } from './commandHandler.ts';
import { StructuredBotLogger } from './logger.ts';
import { StudentWorkspaceManager } from './studentWorkspaceManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>): Promise<void> {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('FIX-009 Task C/E: pure scientific calculator evaluates expressions accurately without eval() and rejects invalid syntax', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'core', 'studentTools.ts'), 'utf8');
  assert.equal(/\beval\s*\(/.test(src), false);
  assert.equal(/\bnew\s+Function\s*\(/.test(src), false);

  const degSin = evaluateScientificExpression('sin(30)', 'DEG');
  assert.equal(degSin.ok, true);
  assert.ok(Math.abs((degSin.value ?? 0) - 0.5) < 1e-9);

  const pow = evaluateScientificExpression('(2 + 3)^2 + sqrt(16)', 'DEG');
  assert.equal(pow.ok, true);
  assert.equal(pow.value, 29);

  const fact = evaluateScientificExpression('5! + abs(-8)', 'RAD');
  assert.equal(fact.ok, true);
  assert.equal(fact.value, 128);

  const divZero = evaluateScientificExpression('10 / 0', 'DEG');
  assert.equal(divZero.ok, false);

  const badTok = evaluateScientificExpression('process.exit(1)', 'DEG');
  assert.equal(badTok.ok, false);
});

test('FIX-009 Task C/E: SM-2 flashcard progression, GPA summary, citations (APA/IEEE/MLA), and text utilities work deterministically', () => {
  const baseTime = 1_700_000_000_000;
  const r1 = computeNextFlashcardReview(
    { easeFactor: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 },
    4,
    baseTime
  );
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 1);

  const r2 = computeNextFlashcardReview(r1, 5, baseTime + 86_400_000);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);

  const r3 = computeNextFlashcardReview(r2, 4, baseTime + 7 * 86_400_000);
  assert.equal(r3.repetitions, 3);
  assert.ok(r3.intervalDays > 6);

  const reset = computeNextFlashcardReview(r3, 1, baseTime + 20 * 86_400_000);
  assert.equal(reset.repetitions, 0);
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.lapses, 1);

  // GPA summary
  const gpa = calculateGpaSummary(
    [
      { id: 'c1', name: 'Algoritma', credits: 3, gradeLetter: 'A', semester: '1' },
      { id: 'c2', name: 'Basis Data', credits: 3, gradeLetter: 'B', semester: '1' },
    ],
    DEFAULT_GPA_SCALE
  );
  assert.equal(gpa.totalCredits, 6);
  assert.equal(gpa.gpa, 3.5);

  // Citations
  const citInput = {
    style: 'APA' as const,
    sourceType: 'JOURNAL' as const,
    authors: ['Budi Santoso'],
    title: 'Sistem Terdistribusi Offline',
    year: '2025',
    publisherOrJournal: 'Jurnal Informatika',
    volume: '12',
    issue: '2',
    pages: '10-20',
  };
  assert.match(formatAcademicCitation(citInput), /Santoso, B\. \(2025\)\./);
  assert.match(formatAcademicCitation({ ...citInput, style: 'IEEE' }), /B\. Santoso, "Sistem Terdistribusi Offline,"/);
  assert.match(formatAcademicCitation({ ...citInput, style: 'MLA' }), /Santoso, Budi\..*2025/);

  // Text metrics & utilities
  const metrics = analyzeTextMetrics('Baris satu.\nBaris dua dengan tiga kata.');
  assert.equal(metrics.lines, 2);
  assert.equal(metrics.words, 7);
  assert.equal(transformTextUtility('  Halo   Dunia\n\n\nLagi  ', 'NORMALIZE_SPACE'), 'Halo Dunia\n\nLagi');
  assert.deepEqual(findAndReplaceText('Foo bar foo', 'foo', 'baz', { caseSensitive: false }), {
    output: 'baz bar baz',
    replacements: 2,
  });
});

test('FIX-009 Task E: StudentWorkspaceManager persists domains atomically, quarantines corrupt JSON safely, detects conflicts, and tracks elapsed Pomodoro time', () => {
  const dir = makeTempDir('cuyara-student-mgr-');
  try {
    const mgr1 = new StudentWorkspaceManager(dir);
    assert.equal(fs.existsSync(path.join(mgr1.getStudentDir(), 'planner.json')), true);

    const b1 = mgr1.upsertScheduleBlock({
      dayOfWeek: 1,
      startTimeHhMm: '08:00',
      endTimeHhMm: '10:00',
      courseName: 'Algoritma',
      room: 'R.201',
    });
    const b2 = mgr1.upsertScheduleBlock({
      dayOfWeek: 1,
      startTimeHhMm: '09:30',
      endTimeHhMm: '11:00',
      courseName: 'Jaringan Komputer',
      room: 'R.202',
    });
    const note = mgr1.upsertNote({
      title: 'Ringkasan UAS',
      subject: 'Algoritma',
      content: 'Pelajari graf & DP',
      pinned: true,
    });
    mgr1.upsertAssignment({
      title: 'Makalah RPL',
      course: 'RPL',
      dueDateYmd: '2099-12-31',
      dueTimeHhMm: '23:59',
      reminderMinutesBefore: 60,
    });

    // Pomodoro pause / resume / elapsed completion
    const t0 = 1_700_000_000_000;
    mgr1.controlFocusTimer('START', { durationMinutes: 25, linkedCourse: 'Algoritma', nowMs: t0 });
    mgr1.controlFocusTimer('PAUSE', { nowMs: t0 + 10 * 60_000 });
    assert.equal(mgr1.computeFocusRemainingMs(t0 + 20 * 60_000), 15 * 60_000);
    mgr1.controlFocusTimer('RESUME', { nowMs: t0 + 20 * 60_000 });
    const afterEnd = mgr1.getSnapshot(t0 + 36 * 60_000);
    assert.equal(afterEnd.focus.sessions.length, 1);
    assert.equal(afterEnd.focus.sessions[0].durationMinutes, 25);

    const conflicts = mgr1.detectScheduleConflicts();
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].blockAId, b1.id);
    assert.equal(conflicts[0].blockBId, b2.id);

    // Export bundle
    const bundle = mgr1.exportBundle();
    assert.equal(bundle.schemaVersion, 1);

    // Corrupt planner.json ONLY, verify reload quarantines planner.json while keeping notes.json intact
    fs.writeFileSync(path.join(mgr1.getStudentDir(), 'planner.json'), '{broken json', 'utf8');
    const mgr2 = new StudentWorkspaceManager(dir);
    assert.equal(mgr2.getQuarantinedFiles().some((f) => f.includes('planner.corrupt.')), true);
    assert.equal(mgr2.getSnapshot().notes.notes.some((n) => n.id === note.id), true);

    // Restore via importBundle REPLACE
    const imp = mgr2.importBundle(bundle, 'REPLACE');
    assert.equal(imp.importedDomains.includes('planner'), true);
    assert.equal(mgr2.getSnapshot().planner.scheduleBlocks.length, 2);

    // Input validation
    assert.throws(() => mgr2.addFinanceTransaction({ type: 'EXPENSE', amount: -500 }));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-009 Task D: CommandHandler productivity commands, zero alias collisions, owner ACL, safe announcement preview/confirm, and offline queue flush', async () => {
  assert.deepEqual(detectCommandAliasCollisions(), []);

  const tenantDir = makeTempDir('cuyara-taskd-tenant-');
  const botDir = makeTempDir('cuyara-taskd-bot-');
  try {
    const logger = new StructuredBotLogger(300);
    const configManager = new ConfigManager(botDir);
    const contactManager = new ContactManager(botDir);
    const studentWorkspace = new StudentWorkspaceManager(tenantDir, logger);
    const botStudentStore = new StudentWorkspaceManager(botDir, logger);

    const dispatched: Array<{ jid: string; text: string }> = [];
    const handler = new CommandHandler({
      botId: 'bot-a',
      configManager,
      contactManager,
      studentWorkspace,
      botStudentStore,
      dispatchAnnouncementDraft: async (token) => {
        const draft = botStudentStore.confirmAnnouncementDraft(token, 'bot-a');
        for (const jid of draft.targetGroupJids) {
          dispatched.push({ jid, text: draft.messageText });
        }
        botStudentStore.markAnnouncementSent(draft.id);
        return { sentGroups: draft.targetGroupJids, queuedGroups: [], draftId: draft.id };
      },
      logger,
      getUptimeMs: () => 10_000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '#poststory',
        message: 'ok',
      }),
      listJoinedGroups: async () => [
        { jid: '120363001@g.us', subject: 'Kelas TI-A', size: 32 },
      ],
    });

    // Owner-only enforcement for WhatsApp non-owners
    for (const cmd of ['#todo list', '#tugas list', '#catatan list', '#kuliah list', '#fokus status', '#pengumuman listgrup', '#arsip list']) {
      const blocked = await handler.execute(cmd, 'WHATSAPP', false);
      assert.equal(blocked.ok, false, `Expected ${cmd} to reject non-owner on WhatsApp`);
    }

    // Case-insensitive commands by owner
    const todoAdd = await handler.execute('#TODO add Belajar Graf | P1 | 2099-12-01', 'WHATSAPP', true);
    assert.equal(todoAdd.ok, true);
    assert.equal(studentWorkspace.getSnapshot().planner.tasks.length, 1);

    const tugasAdd = await handler.execute('#Tugas add Makalah AI | AI | 2099-11-20', 'WHATSAPP', true);
    assert.equal(tugasAdd.ok, true);
    assert.equal(studentWorkspace.getSnapshot().assignments.assignments.length, 1);

    const catAdd = await handler.execute('#CaTaTaN add Catatan Basdat | Normalisasi 3NF', 'WHATSAPP', true);
    assert.equal(catAdd.ok, true);
    assert.equal(studentWorkspace.getSnapshot().notes.notes.length, 1);

    const kulAdd = await handler.execute('#kuliah add Senin 08:00-10:00 Algoritma @R.301', 'WHATSAPP', true);
    assert.equal(kulAdd.ok, true);
    assert.equal(studentWorkspace.getSnapshot().planner.scheduleBlocks.length, 1);

    const fokStart = await handler.execute('#fokus start 15 Sistem Operasi', 'WHATSAPP', true);
    assert.equal(fokStart.ok, true);
    assert.equal(studentWorkspace.getSnapshot().focus.timer.status, 'RUNNING');

    const fmt = await handler.execute('#format upper halo mahasiswa', 'WHATSAPP', false);
    assert.equal(fmt.ok, true);
    assert.match(fmt.output, /^HALO MAHASISWA\n/);
    assert.match(fmt.output, /2 kata/);

    // Quoted reply archive on bot-scoped store
    const arsipReply = await handler.execute('#arsip reply Pengumuman Dosen', 'WHATSAPP', true, {
      remoteJid: '120363001@g.us',
      senderName: 'Ketua Kelas',
      quotedText: 'Besok kuliah pindah jam 10:00',
    });
    assert.equal(arsipReply.ok, true);
    assert.equal(botStudentStore.getSnapshot().archive.items.length, 1);

    // #pengumuman safety flow: invalid non-group rejected, draft created without sending, confirm sends, duplicate rejected
    const badGroup = await handler.execute('#pengumuman draft 628123456@s.whatsapp.net | Halo', 'WHATSAPP', true);
    assert.equal(badGroup.ok, false);

    const draftRes = await handler.execute('#pengumuman draft 120363001@g.us | Besok UTS jam 08:00', 'WHATSAPP', true);
    assert.equal(draftRes.ok, true);
    assert.equal(dispatched.length, 0);
    const tokenMatch = draftRes.output.match(/confirm\s+([A-F0-9]{6})/i);
    assert.ok(tokenMatch, 'Expected confirmation token in #pengumuman draft output');
    const token = tokenMatch[1];

    // Duplicate draft rejected within 10 minutes
    const dupRes = await handler.execute('#pengumuman draft 120363001@g.us | Besok UTS jam 08:00', 'WHATSAPP', true);
    assert.equal(dupRes.ok, false);

    // Confirm dispatches message
    const confirmRes = await handler.execute(`#pengumuman confirm ${token}`, 'WHATSAPP', true);
    assert.equal(confirmRes.ok, true);
    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].jid, '120363001@g.us');

    // Offline WA queue dedup + flush via WhatsAppBotRuntime
    const q1 = botStudentStore.enqueueWhatsAppMessage({
      botId: 'bot-a',
      targetJid: '120363001@g.us',
      messageText: 'Pesan antrean offline',
      kind: 'PRODUCTIVITY',
    });
    const q2 = botStudentStore.enqueueWhatsAppMessage({
      botId: 'bot-a',
      targetJid: '120363001@g.us',
      messageText: 'Pesan antrean offline',
      kind: 'PRODUCTIVITY',
    });
    assert.equal(q1.deduplicated, false);
    assert.equal(q2.deduplicated, true);

    const rt = new WhatsAppBotRuntime(botDir, {
      botId: 'bot-a',
      sharedStudentWorkspace: studentWorkspace,
    });
    try {
      const sentPayloads: string[] = [];
      (rt as unknown as { activeSocket: WASocket | null; connectionState: string }).connectionState = 'CONNECTED';
      (rt as unknown as { activeSocket: WASocket | null }).activeSocket = {
        sendMessage: async (_jid: string, content: { text?: string }) => {
          sentPayloads.push(content.text || '');
          return { key: { id: 'sent-1' } };
        },
      } as unknown as WASocket;

      const flushRes = await rt.flushPendingWhatsAppQueue();
      assert.equal(flushRes.sentCount, 1);
      assert.equal(sentPayloads[0], 'Pesan antrean offline');
    } finally {
      await rt.shutdown();
    }
  } finally {
    fs.rmSync(tenantDir, { recursive: true, force: true });
    fs.rmSync(botDir, { recursive: true, force: true });
  }
});

test('FIX-009 Task C/E: HTTP /api/student/* endpoints enforce multi-bot queue/archive isolation and serve snapshot & CSV safely', async () => {
  const dataDir = makeTempDir('cuyara-student-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;
  try {
    await withEnv(
      {
        BOT_STORAGE_DIR: dataDir,
        PORT: '0',
        HOST: '127.0.0.1',
        NODE_ENV: 'test',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_ANDROID_AUTOSTART: '0',
        CUYARA_LOCAL_RPC_TOKEN: 'test-student-token',
      },
      async () => {
        handle = await startCuyaraServer();
        const base = `http://127.0.0.1:${handle.port}`;
        const headers = (botId = 'default') => ({
          'content-type': 'application/json',
          'x-cuyara-local-token': 'test-student-token',
          'x-bot-id': botId,
        });

        // Create second bot
        const botRes = await fetch(`${base}/api/bots`, {
          method: 'POST',
          headers: headers('default'),
          body: JSON.stringify({ id: 'kampus-2', label: 'Bot Kampus 2' }),
        });
        assert.equal(botRes.status, 200);

        // Save calculator & finance formula-injection safe CSV test
        const calcRes = await fetch(`${base}/api/student/calc/evaluate`, {
          method: 'POST',
          headers: headers('default'),
          body: JSON.stringify({ expression: 'sqrt(81) + 1', angleMode: 'DEG' }),
        });
        assert.equal(calcRes.status, 200);

        const finRes = await fetch(`${base}/api/student/finance/transaction`, {
          method: 'POST',
          headers: headers('default'),
          body: JSON.stringify({ type: 'EXPENSE', amount: 25000, category: 'Print', note: '=SUM(A1)' }),
        });
        assert.equal(finRes.status, 200);

        const csvRes = await fetch(`${base}/api/student/finance/export.csv`, {
          headers: { 'x-cuyara-local-token': 'test-student-token', 'x-bot-id': 'default' },
        });
        assert.equal(csvRes.status, 200);
        const csvText = await csvRes.text();
        assert.match(csvText, /'=SUM\(A1\)/);

        // Per-bot WA queue & botArchive isolation between default vs kampus-2
        await fetch(`${base}/api/student/archive`, {
          method: 'POST',
          headers: headers('default'),
          body: JSON.stringify({ scope: 'BOT', kind: 'WA_CHAT', title: 'Arsip Bot 1', content: 'Isi 1' }),
        });
        await fetch(`${base}/api/student/wa/queue`, {
          method: 'POST',
          headers: headers('kampus-2'),
          body: JSON.stringify({ targetJid: '628111111111@s.whatsapp.net', messageText: 'Queue Bot 2' }),
        });

        const snapDefault = (await (await fetch(`${base}/api/student/snapshot`, { headers: headers('default') })).json()) as {
          botArchive: Array<{ title: string }>;
          waQueue: { queue: Array<{ messageText: string }> };
        };
        const snapBot2 = (await (await fetch(`${base}/api/student/snapshot`, { headers: headers('kampus-2') })).json()) as {
          botArchive: Array<{ title: string }>;
          waQueue: { queue: Array<{ messageText: string }> };
        };

        assert.equal(snapDefault.botArchive.some((a) => a.title === 'Arsip Bot 1'), true);
        assert.equal(snapBot2.botArchive.some((a) => a.title === 'Arsip Bot 1'), false);
        assert.equal(snapDefault.waQueue.queue.some((q) => q.messageText === 'Queue Bot 2'), false);
        assert.equal(snapBot2.waQueue.queue.some((q) => q.messageText === 'Queue Bot 2'), true);
      }
    );
  } finally {
    if (handle) {
      await (handle as { close: () => Promise<void> }).close();
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('FIX-009 Runtime Safety: Student Workspace files contain zero \\p{}/\\P{} Unicode property regexes and zero eval()/new Function()', () => {
  const rootDir = process.cwd();
  const files = [
    path.join(rootDir, 'src', 'core', 'studentTools.ts'),
    path.join(rootDir, 'src', 'core', 'studentTypes.ts'),
    path.join(rootDir, 'src', 'components', 'StudentWorkspaceView.tsx'),
    path.join(rootDir, 'server', 'studentWorkspaceManager.ts'),
    path.join(rootDir, 'server', 'commandHandler.ts'),
  ];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/\\(?:p|P)\{[^}]*\}/.test(content), false, `Found Unicode property escape in ${file}`);
    assert.equal(/\beval\s*\(|\bnew\s+Function\s*\(/.test(content), false, `Found eval/Function in ${file}`);
  }
});
