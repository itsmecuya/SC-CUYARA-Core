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
    assert.equal(resetItem?.localPreviewPath, '/api/bot/assets/CUYARA_MENU_BANNER_URL/local');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AssetConfigManager: first-run initializes all 8 menu defaults offline, isolates QRIS, and restoreMenuDefaults preserves QRIS', async () => {
  const dir = makeTempDir('cuyara-asset-defaults-');
  try {
    const mgr = new AssetConfigManager({
      sharedRootDir: dir,
      fetchFn: async () => {
        throw new Error('Network offline');
      },
    });

    const snap = mgr.getSnapshot();
    const menuItems = snap.items.filter((i) => i.category === 'MENU');
    assert.equal(menuItems.length, 8);
    for (const item of menuItems) {
      assert.equal(item.source, 'LOCAL_FALLBACK', `${item.key} should default to LOCAL_FALLBACK`);
      assert.equal(item.hasLocalFallback, true, `${item.key} must have local fallback file`);
      assert.equal(
        item.defaultUrl,
        `/api/bot/assets/${item.key}/local`,
        `${item.key} defaultUrl should reference local endpoint`
      );
      assert.equal(item.lastCheckStatus, 'REACHABLE');
    }

    // Offline image loading succeeds from bundled local asset
    const bannerBuf = await mgr.resolveMediaBuffer('CUYARA_MENU_BANNER_URL');
    assert.ok(bannerBuf && bannerBuf.source === 'LOCAL_FALLBACK' && bannerBuf.buffer.length > 0);

    // QRIS must never use donation.jpg or banner.jpg
    const qrisLocal = mgr.getLocalAssetBuffer('CUYARA_QRIS_IMAGE_URL');
    const donationLocal = mgr.getLocalAssetBuffer('CUYARA_MENU_DONATION_IMAGE_URL');
    const bannerLocal = mgr.getLocalAssetBuffer('CUYARA_MENU_BANNER_URL');
    assert.ok(donationLocal && bannerLocal);
    if (qrisLocal) {
      assert.equal(path.basename(qrisLocal.filePath), 'qris.jpg');
      assert.notDeepEqual(qrisLocal.buffer, donationLocal.buffer);
      assert.notDeepEqual(qrisLocal.buffer, bannerLocal.buffer);
    }

    // Save custom URLs on both menu item and QRIS
    const customMenuUrl = 'https://example.com/custom-banner.jpg';
    const customQrisUrl = 'https://example.com/custom-qris.jpg';
    await mgr.updateAssetUrl('CUYARA_MENU_BANNER_URL', customMenuUrl);
    await mgr.updateAssetUrl('CUYARA_QRIS_IMAGE_URL', customQrisUrl);

    // Unreachable CDN gracefully falls back to local buffer
    const fallbackBuf = await mgr.resolveMediaBuffer('CUYARA_MENU_BANNER_URL');
    assert.ok(fallbackBuf && fallbackBuf.source === 'LOCAL_FALLBACK' && fallbackBuf.buffer.length > 0);

    // Unreachable test marks UNREACHABLE accurately
    const testFail = await mgr.testAssetUrl('CUYARA_MENU_BANNER_URL');
    assert.equal(testFail.reachable, false);
    assert.equal(testFail.status, 'UNREACHABLE');

    // restoreMenuDefaults resets only the 8 MENU keys and strictly preserves custom QRIS URL
    const restored = mgr.restoreMenuDefaults();
    const restoredBanner = restored.items.find((i) => i.key === 'CUYARA_MENU_BANNER_URL');
    const restoredQris = restored.items.find((i) => i.key === 'CUYARA_QRIS_IMAGE_URL');
    assert.equal(restoredBanner?.url, '');
    assert.equal(restoredBanner?.source, 'LOCAL_FALLBACK');
    assert.equal(restoredQris?.url, customQrisUrl);
    assert.equal(restoredQris?.source, 'CUSTOM');

    // Persists across restart
    const reloaded = new AssetConfigManager({ sharedRootDir: dir });
    const reloadedQris = reloaded.getSnapshot().items.find((i) => i.key === 'CUYARA_QRIS_IMAGE_URL');
    const reloadedBanner = reloaded.getSnapshot().items.find((i) => i.key === 'CUYARA_MENU_BANNER_URL');
    assert.equal(reloadedQris?.url, customQrisUrl);
    assert.equal(reloadedBanner?.source, 'LOCAL_FALLBACK');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
