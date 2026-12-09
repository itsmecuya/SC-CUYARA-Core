import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyConfigMigration,
  assertNoSensitiveSessionOrCredentialData,
  CONFIG_MIGRATION_FORMAT,
  exportEncryptedConfigMigration,
  previewConfigMigration,
  type ConfigMigrationState,
} from './configMigration.ts';
import { DEFAULT_PRIVACY_SETTINGS } from './configManager.ts';
import { encryptBackupBundle } from './smartResponder.ts';

function makeBaseState(overrides?: Partial<ConfigMigrationState>): ConfigMigrationState {
  return {
    config: {
      autoReadStatus: true,
      autoLikeStatus: true,
      downloadMediaStatus: true,
      sensorNomor: false,
      antiTelpon: false,
      autoKickStory: false,
      viewOnce: true,
      antiDeleteMessage: true,
      antiEditMessage: true,
      autoFollowChannel: false,
      accessMode: 'SELF',
      batteryMode: 'BALANCED',
      language: 'id',
      emojis: ['🔥', '❤️'],
      blackList: [],
      whiteList: [],
      priorityNumbers: ['628111111111'],
      forwardTargetMode: 'OWNER',
      forwardTargetJid: '',
      commandPrefixes: ['#', '.', '!'],
      commandTriggerMode: 'PREFIX_OPTIONAL',
      customCommandPrefix: '',
      commandCaseInsensitive: true,
      privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
      downloadFolder: 'core_downloads',
    },
    priorityEntries: [
      {
        phoneNumber: '628111111111',
        alias: 'Boss',
        enabled: true,
        forwardPersonalChat: true,
        forwardStory: true,
        forwardAntiDelete: true,
        forwardAntiEdit: true,
        mediaOnly: false,
        updatedAtMs: 1000,
      },
    ],
    keywordAlerts: [
      {
        id: 'alr_1',
        keyword: 'urgent',
        caseSensitive: false,
        targetScope: 'ALL',
        enabled: true,
        hitCount: 0,
        lastMatchedAtMs: null,
      },
    ],
    contactMonitors: [],
    groupSettings: {
      antiSpam: true,
      antiFlood: false,
      maxMessagesPer10s: 6,
      antiLink: false,
      welcomeEnabled: false,
      welcomeTemplate: 'Welcome {user}',
      goodbyeEnabled: false,
      goodbyeTemplate: 'Bye {user}',
    },
    templates: [
      {
        id: 'tpl_1',
        name: 'Greeting',
        category: 'UMUM',
        content: 'Halo kak!',
        updatedAtMs: 1000,
      },
    ],
    profiles: [],
    forwarding: {
      defaultMode: 'OWNER',
      defaultTargetJid: '',
      rules: [
        {
          id: 'fwd_1',
          scope: 'CATEGORY',
          key: 'PRIORITY',
          mode: 'OWNER',
          targetJid: '',
          enabled: true,
          updatedAtMs: 1000,
        },
      ],
    },
    workflows: [
      {
        id: 'wf_1',
        name: 'Lead Notify',
        description: 'Notify urgent',
        enabled: true,
        trigger: 'INCOMING_MESSAGE',
        conditions: [{ field: 'keyword', operator: 'contains', value: 'order' }],
        actions: [{ type: 'CREATE_NOTIFICATION', template: 'Order masuk' }],
        executionCount: 0,
        lastExecutedAtMs: null,
        lastError: null,
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ],
    smartResponder: {
      rules: [
        {
          id: 'ar_1',
          name: 'Jam Kerja',
          enabled: true,
          keywords: ['halo'],
          matchMode: 'contains',
          scope: 'private',
          replyText: 'Halo juga!',
          cooldownSec: 30,
          hitCount: 0,
          createdAtMs: 1000,
          updatedAtMs: 1000,
        },
      ],
      afk: {
        enabled: false,
        reason: 'Sibuk',
        sinceMs: null,
        cooldownSec: 300,
        autoDisableOnOwnerMessage: true,
        replyTemplate: 'AFK',
      },
      businessHours: {
        enabled: false,
        timezoneOffsetMinutes: 420,
        openTime: '08:00',
        closeTime: '17:00',
        activeDays: [1, 2, 3, 4, 5],
        scope: 'private',
        cooldownSec: 600,
        afterHoursReply: 'Tutup',
      },
    },
    geminiAutoReply: {
      enabled: false,
      tone: 'RAMAH',
      customPersona: 'Core helper',
    },
    opsToolkit: {
      reminders: [],
      cashEntries: [],
    },
    privateForwarder: {
      enabled: false,
      destinations: [],
      mediaFilter: {
        text: true,
        image: true,
        video: true,
        document: true,
        audio: true,
        voiceNote: true,
        sticker: true,
      },
      excludedDigits: [],
    },
    personalReminderTodo: {
      ownerNotificationJid: '',
      defaultChannel: 'BOTH',
      timeZone: 'Asia/Jakarta',
      reminders: [],
      todos: [],
    },
    pluginConfigs: {
      'auto-read-status': { enabled: true, config: { delayMs: 250 } },
    },
    ...overrides,
  };
}

test('CORE-MIGRATION-01: Encrypted export uses CUYARA_CORE_CONFIG_MIGRATION_V1 and excludes session/secrets', () => {
  const state = makeBaseState();
  const { fileName, envelope } = exportEncryptedConfigMigration({
    currentState: state,
    passphrase: 'core-strong-passphrase',
  });

  assert.match(fileName, /^cuyara-core-migration-.*\.cuyara\.mig\.enc$/);
  assert.equal(envelope.format, CONFIG_MIGRATION_FORMAT);
  assert.equal(envelope.algorithm, 'aes-256-gcm');
  assert.equal(envelope.targetPackage, 'com.cuyara.core');
  assert.equal(envelope.excludesAuthSession, true);
  assert.equal(envelope.excludesSecrets, true);

  // Clean Core target (different defaults / empty lists) shows 0 list conflicts
  const freshCore = makeBaseState({
    priorityEntries: [],
    keywordAlerts: [],
    templates: [],
    forwarding: { defaultMode: 'OWNER', defaultTargetJid: '', rules: [] },
    workflows: [],
    smartResponder: { ...state.smartResponder, rules: [] },
    pluginConfigs: {},
  });
  freshCore.geminiAutoReply = { ...state.geminiAutoReply, excludedNumbers: [] };

  const cleanPreview = previewConfigMigration({
    envelopeOrPayload: envelope,
    passphrase: 'core-strong-passphrase',
    currentState: freshCore,
  });
  assert.equal(cleanPreview.report.valid, true);
  assert.equal(cleanPreview.report.conflicts.length, 0);

  // Re-importing onto already populated Core target detects existing colliding keys
  const populatedPreview = previewConfigMigration({
    envelopeOrPayload: envelope,
    passphrase: 'core-strong-passphrase',
    currentState: state,
  });
  assert.equal(populatedPreview.report.valid, true);
  assert.ok(populatedPreview.report.conflicts.some((c) => c.section === 'workflows'));
  assert.ok(populatedPreview.report.conflicts.some((c) => c.section === 'templates'));
});

test('CORE-MIGRATION-02: Strict validator rejects injected WhatsApp session or API credentials', () => {
  assert.throws(
    () =>
      assertNoSensitiveSessionOrCredentialData({
        config: { language: 'id' },
        creds: { noiseKey: { private: 'secret' } },
      }),
    /ditolak/i
  );

  assert.throws(
    () =>
      assertNoSensitiveSessionOrCredentialData({
        geminiAutoReply: { geminiApiKey: 'AIza-secret' },
      }),
    /ditolak/i
  );

  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: {
          config: { downloadFolder: '../auth_info_baileys' },
        },
        currentState: makeBaseState(),
      }),
    /ditolak/i
  );
});

test('CORE-MIGRATION-03: Supports one-way encrypted import from Lite CUYARA_ENC_BACKUP_V1 with conflict preview & resolution', () => {
  const liteLegacyBundle = {
    schemaVersion: 2,
    exportedAtMs: 1700000000,
    excludesAuthSession: true,
    sourceProduct: 'CUYARA Lite',
    config: { ...makeBaseState().config, language: 'en' as const },
    templates: [
      {
        id: 'tpl_1',
        name: 'Greeting',
        category: 'UMUM',
        content: 'Hello from Lite!',
        updatedAtMs: 2000,
      },
      {
        id: 'tpl_2',
        name: 'Invoice',
        category: 'BISNIS',
        content: 'Tagihan Anda...',
        updatedAtMs: 2000,
      },
    ],
    workflowsSnapshot: {
      workflows: [
        {
          id: 'wf_1',
          name: 'Lead Notify',
          description: 'Updated description',
          enabled: true,
          trigger: 'INCOMING_MESSAGE',
          conditions: [],
          actions: [{ type: 'CREATE_NOTIFICATION', template: 'From Lite' }],
          executionCount: 5,
          lastExecutedAtMs: null,
          lastError: null,
          createdAtMs: 1000,
          updatedAtMs: 2000,
        },
      ],
      logs: [],
    },
  };

  const legacyEnvelope = encryptBackupBundle(liteLegacyBundle, 'lite-pass-2026');
  const currentCore = makeBaseState();

  const { report } = previewConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
  });

  assert.equal(report.sourceFormat, 'CUYARA_ENC_BACKUP_V1');
  assert.ok(report.warnings.some((w) => /CUYARA Lite/i.test(w)));
  assert.ok(report.conflicts.some((c) => c.section === 'config' && c.key === 'language'));
  assert.ok(report.conflicts.some((c) => c.section === 'templates' && c.key === 'Greeting'));
  assert.ok(report.conflicts.some((c) => c.section === 'workflows' && c.key === 'Lead Notify'));

  // 1) SKIP_EXISTING preserves Core's language & Greeting content, adds Invoice
  const skipped = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'SKIP_EXISTING',
  });
  assert.equal(skipped.nextState.config.language, 'id');
  assert.equal(skipped.nextState.templates.find((t) => t.name === 'Greeting')?.content, 'Halo kak!');
  assert.equal(skipped.nextState.templates.length, 2);

  // 2) RENAME_DUPLICATES keeps both Core and Imported templates/workflows
  const renamed = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'RENAME_DUPLICATES',
  });
  assert.equal(renamed.nextState.templates.length, 3);
  assert.ok(renamed.nextState.templates.some((t) => t.name === 'Greeting (Imported)'));
  assert.equal(renamed.nextState.workflows.length, 2);
  assert.ok(renamed.nextState.workflows.some((w) => w.name === 'Lead Notify (Imported)'));

  // 3) OVERWRITE replaces conflicting entries & config keys
  const overwritten = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'OVERWRITE',
  });
  assert.equal(overwritten.nextState.config.language, 'en');
  assert.equal(
    overwritten.nextState.templates.find((t) => t.name === 'Greeting')?.content,
    'Hello from Lite!'
  );

  // 4) REPLACE_ALL replaces selected section wholesale
  const replaced = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'REPLACE_ALL',
    selectedSections: ['templates'],
  });
  assert.equal(replaced.summary.appliedSections.length, 1);
  assert.equal(replaced.nextState.config.language, 'id');
  assert.equal(replaced.nextState.templates.length, 2);
});
