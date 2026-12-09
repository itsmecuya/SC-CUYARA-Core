import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUYARA_README_RAW_URL,
  loadCuyaraReadme,
  resolveMarkdownHref,
  resolveMarkdownImageSrc,
  writeReadmeCache,
  type KeyValueStorage,
} from './githubReadme.ts';
import {
  DEFAULT_SECURITY_LOCK,
  loadPersistedConsoleState,
  savePersistedConsoleState,
  type PersistedConsoleState,
} from './persistence.ts';
import { DEFAULT_ACCOUNT_CONFIG, provisionAccountPaths } from './runtimeManager.ts';
import { DEFAULT_WATCHDOG_CONFIG } from './watchdog.ts';
import { DEFAULT_ANTI_BAN_THROTTLE } from './broadcast.ts';
import { PENDING_V2_CONTRACT_PLUGINS } from './v2Adapter.ts';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test('resolveMarkdownHref blocks unsafe protocols and resolves relative repo paths', () => {
  assert.equal(resolveMarkdownHref('javascript:alert(1)'), null);
  assert.equal(resolveMarkdownHref('data:text/html,<script>'), null);
  assert.equal(
    resolveMarkdownHref('docs/guide.md'),
    'https://github.com/itsmeecuya/CUYARA-Core/blob/main/docs/guide.md'
  );
  assert.equal(resolveMarkdownHref('#section-1'), '#section-1');
  assert.equal(
    resolveMarkdownHref('https://github.com/itsmeecuya/CUYARA-Core/releases'),
    'https://github.com/itsmeecuya/CUYARA-Core/releases'
  );
});

test('resolveMarkdownImageSrc enforces HTTPS and resolves relative assets to raw repo base', () => {
  assert.equal(resolveMarkdownImageSrc('http://example.com/banner.png'), null);
  assert.equal(resolveMarkdownImageSrc('javascript:alert(1)'), null);
  assert.equal(
    resolveMarkdownImageSrc('./assets/banner.png'),
    'https://raw.githubusercontent.com/itsmeecuya/CUYARA-Core/main/assets/banner.png'
  );
  assert.equal(
    resolveMarkdownImageSrc('https://img.shields.io/badge/Platform-Android-3DDC84'),
    'https://img.shields.io/badge/Platform-Android-3DDC84'
  );
});

test('loadCuyaraReadme fetches live README, stores ETag cache, and falls back when offline or rate-limited', async () => {
  const storage = createMemoryStorage();
  let capturedUrl = '';

  const okFetch = (async (input: RequestInfo | URL) => {
    capturedUrl = String(input);
    return new Response('# CUYARA\n\nLive README content.', {
      status: 200,
      headers: {
        etag: '"abc123"',
        'last-modified': 'Fri, 04 Dec 2026 12:00:00 GMT',
      },
    });
  }) as typeof fetch;

  const live = await loadCuyaraReadme({
    fetchImpl: okFetch,
    storage,
    isOnline: () => true,
    nowMs: () => 1000,
  });

  assert.equal(capturedUrl, CUYARA_README_RAW_URL);
  assert.equal(live.source, 'network');
  assert.equal(live.markdown, '# CUYARA\n\nLive README content.');
  assert.equal(live.etag, '"abc123"');
  assert.equal(live.errorKind, null);

  // Offline fallback returns cached markdown
  const offlineFallback = await loadCuyaraReadme({
    fetchImpl: okFetch,
    storage,
    isOnline: () => false,
    nowMs: () => 2000,
  });
  assert.equal(offlineFallback.source, 'cache-fallback');
  assert.equal(offlineFallback.errorKind, 'offline');
  assert.equal(offlineFallback.markdown, '# CUYARA\n\nLive README content.');

  // Rate limit fallback returns cached markdown
  const rateLimitedFetch = (async () => new Response('Rate limited', { status: 429 })) as typeof fetch;
  const rateFallback = await loadCuyaraReadme({
    fetchImpl: rateLimitedFetch,
    storage,
    isOnline: () => true,
    nowMs: () => 3000,
  });
  assert.equal(rateFallback.source, 'cache-fallback');
  assert.equal(rateFallback.errorKind, 'rate-limit');
  assert.equal(rateFallback.markdown, '# CUYARA\n\nLive README content.');
});

test('loadCuyaraReadme returns explicit error when empty or failing without cache', async () => {
  const storage = createMemoryStorage();
  const emptyFetch = (async () => new Response('   \n  ', { status: 200 })) as typeof fetch;

  const emptyRes = await loadCuyaraReadme({
    fetchImpl: emptyFetch,
    storage,
    isOnline: () => true,
  });
  assert.equal(emptyRes.source, 'none');
  assert.equal(emptyRes.markdown, null);
  assert.equal(emptyRes.errorKind, 'empty');

  // Seed valid cache and confirm HTTP 500 uses cache fallback
  writeReadmeCache(storage, {
    markdown: '# Cached',
    etag: null,
    lastModified: null,
    fetchedAtMs: 500,
  });
  const failFetch = (async () => new Response('Server error', { status: 500 })) as typeof fetch;
  const httpFallback = await loadCuyaraReadme({
    fetchImpl: failFetch,
    storage,
    isOnline: () => true,
  });
  assert.equal(httpFallback.source, 'cache-fallback');
  assert.equal(httpFallback.errorKind, 'http');
  assert.equal(httpFallback.markdown, '# Cached');
});

test('console state persistence saves Settings approvals while keeping AI enabled locked to false', () => {
  const storage = createMemoryStorage();
  const initial: PersistedConsoleState = {
    version: 1,
    runtime: {
      accounts: [
        {
          id: 'acc_test',
          label: 'Test Account',
          phoneNumberHint: '',
          state: 'STOPPED',
          requiresQrPairing: true,
          qrPayload: null,
          pairingCode: null,
          isPendingV2Source: true,
          activeSocketId: null,
          sessionPresent: false,
          reconnectAttempts: 0,
          bootCount: 0,
          lastError: null,
          lastHealthCheckMs: null,
          storagePaths: provisionAccountPaths('acc_test'),
          config: { ...DEFAULT_ACCOUNT_CONFIG },
        },
      ],
      logs: [],
    },
    accessRules: [],
    tasks: [],
    plugins: PENDING_V2_CONTRACT_PLUGINS,
    aiGovernance: {
      enabled: false,
      ownerApprovedProvider: false,
      ownerApprovedDataScope: false,
      ownerApprovedSpendLimit: false,
    },
    securityLock: { ...DEFAULT_SECURITY_LOCK },
    watchdogConfig: { ...DEFAULT_WATCHDOG_CONFIG },
    throttleConfig: { ...DEFAULT_ANTI_BAN_THROTTLE },
    broadcastTemplates: [],
    autoResponderRules: [],
    processedMedia: [],
  };

  savePersistedConsoleState(storage, {
    ...initial,
    aiGovernance: {
      enabled: true, // Attempted override must be forced false
      ownerApprovedProvider: true,
      ownerApprovedDataScope: true,
      ownerApprovedSpendLimit: false,
    },
  });

  const restored = loadPersistedConsoleState(storage, initial);
  assert.equal(restored.aiGovernance.enabled, false);
  assert.equal(restored.aiGovernance.ownerApprovedProvider, true);
  assert.equal(restored.aiGovernance.ownerApprovedDataScope, true);
  assert.equal(restored.aiGovernance.ownerApprovedSpendLimit, false);
});
