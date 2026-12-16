import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssetConfigManager, isValidAssetConfigKey } from './assetConfigManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('AssetConfigManager: enforces HTTPS-only, rejects SSRF/unsafe schemes, persists across reload, and resets cleanly', async () => {
  const dir = makeTempDir('cuyara-asset-cfg-');
  try {
    const mgr = new AssetConfigManager({
      sharedRootDir: dir,
      fetchFn: async (input) => {
        const url = String(input);
        if (url.includes('ok-image')) {
          return new Response(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), {
            status: 200,
            headers: { 'content-type': 'image/jpeg' },
          });
        }
        return new Response('not found', { status: 404 });
      },
    });

    assert.equal(isValidAssetConfigKey('CUYARA_MENU_BANNER_URL'), true);
    assert.equal(isValidAssetConfigKey('CUYARA_QRIS_IMAGE_URL'), true);
    assert.equal(isValidAssetConfigKey('INVALID_KEY'), false);

    // Reject unsafe schemes and private/loopback hosts
    for (const bad of [
      'http://cdn.zass.in/plain-http.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      'file:///etc/passwd',
      'https://localhost/banner.jpg',
      'https://127.0.0.1/banner.jpg',
      'https://192.168.1.10/banner.jpg',
      'https://169.254.169.254/latest/meta-data/',
    ]) {
      await assert.rejects(() => mgr.updateAssetUrl('CUYARA_MENU_BANNER_URL', bad));
    }

    // Valid HTTPS URL persists across reload
    const validUrl = 'https://example.com/ok-image.jpg';
    const saved = await mgr.updateAssetUrl('CUYARA_MENU_BANNER_URL', validUrl);
    const savedItem = saved.items.find((i) => i.key === 'CUYARA_MENU_BANNER_URL');
    assert.equal(savedItem?.url, validUrl);
    assert.equal(savedItem?.source, 'CUSTOM');

    const probe = await mgr.testAssetUrl('CUYARA_MENU_BANNER_URL');
    assert.equal(probe.reachable, true);
    assert.equal(probe.status, 'REACHABLE');
    assert.equal(probe.contentType, 'image/jpeg');

    const reloaded = new AssetConfigManager({ sharedRootDir: dir });
    const reloadedItem = reloaded
      .getSnapshot()
      .items.find((i) => i.key === 'CUYARA_MENU_BANNER_URL');
    assert.equal(reloadedItem?.url, validUrl);
    assert.equal(reloadedItem?.lastCheckStatus, 'REACHABLE');

    // Reset clears custom URL and falls back to bundled default local thumbnail
    const resetSnap = await reloaded.updateAssetUrl('CUYARA_MENU_BANNER_URL', '');
    const resetItem = resetSnap.items.find((i) => i.key === 'CUYARA_MENU_BANNER_URL');
    assert.equal(resetItem?.url, '');
    assert.equal(resetItem?.source, 'LOCAL_FALLBACK');
    assert.equal(resetItem?.hasLocalFallback, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
