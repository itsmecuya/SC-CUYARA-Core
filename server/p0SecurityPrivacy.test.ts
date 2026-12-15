import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ConnectionNotifier } from './connectionNotifier.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { resolveMessageAccessContext } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('P0 Privacy: ConfigManager defaults developer notification off and scrubs legacy hardcoded number on load', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.reconnectNotifyDeveloperEnabled, false);
  assert.equal(DEFAULT_SERVER_CONFIG.reconnectNotifyDeveloperNumber, '');
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.reconnectNotifyDeveloperEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.reconnectNotifyDeveloperNumber, '');

  const dir = makeTempDir('cuyara-p0-cfg-');
  try {
    fs.writeFileSync(
      path.join(dir, 'config.json'),
      JSON.stringify({
        reconnectNotifyDeveloperEnabled: true,
        reconnectNotifyDeveloperNumber: '628172300004',
        accessMode: 'SELF',
      }),
      'utf8'
    );

    const cfgMgr = new ConfigManager(dir);
    assert.equal(cfgMgr.get().reconnectNotifyDeveloperEnabled, false);
    assert.equal(cfgMgr.get().reconnectNotifyDeveloperNumber, '');

    // Preserves explicit non-legacy opt-in number
    cfgMgr.update({
      reconnectNotifyDeveloperEnabled: true,
      reconnectNotifyDeveloperNumber: '628123450000',
    });
    const reloaded = new ConfigManager(dir);
    assert.equal(reloaded.get().reconnectNotifyDeveloperEnabled, true);
    assert.equal(reloaded.get().reconnectNotifyDeveloperNumber, '628123450000');

    // MultiBot isolation intact
    const multiDir = makeTempDir('cuyara-p0-multi-');
    try {
      const mgr = new MultiBotManager(multiDir);
      const b1 = mgr.addBot({ label: 'Bot A' });
      const b2 = mgr.addBot({ label: 'Bot B' });
      assert.notEqual(b1.id, b2.id);
      assert.equal(b1.config.reconnectNotifyDeveloperEnabled, false);
      assert.equal(b2.config.reconnectNotifyDeveloperNumber, '');
      await mgr.shutdownAll();
    } finally {
      fs.rmSync(multiDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('P0 Telemetry & Pairing: ConnectionNotifier never delivers external telemetry or QRIS promo during pairing or normal connect', async () => {
  const dir = makeTempDir('cuyara-p0-notif-');
  try {
    const logger = new StructuredBotLogger(50);
    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger,
    });

    const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
    const sock = {
      user: { id: '628550001122:1@s.whatsapp.net', name: 'OwnerUser' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, payload });
        return { key: { id: `p0-${sent.length}` } };
      },
    } as unknown as WASocket;

    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Utama',
      sensorNomor: false,
      isInitialPairing: true,
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '628550001122',
        developerEnabled: false,
        developerNumber: '',
      },
    });

    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '628550001122@s.whatsapp.net');
    assert.equal(sent[0].payload.image, undefined);
    assert.equal(sent.some((m) => m.jid.includes('628172300004')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('P0 Security: Former hardcoded number 628172300004 cannot bypass owner authorization', async () => {
  const sock = {
    user: { id: '628550001122:1@s.whatsapp.net', lid: '9988776655@lid' },
    signalRepository: {
      lidMapping: {
        getPNForLID: async (lid: string) => {
          if (lid === '777888999@lid') return '628172300004:0@s.whatsapp.net';
          if (lid === '9988776655@lid') return '628550001122:1@s.whatsapp.net';
          return null;
        },
      },
    },
  } as unknown as WASocket;

  const dmAttempt = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '628172300004@s.whatsapp.net', fromMe: false },
  } as WAMessage);
  assert.equal(dmAttempt.isOwner, false);
  assert.equal(dmAttempt.matchedOwnerReason, 'NON_OWNER');

  const groupLidAttempt = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '120363000001@g.us', participant: '777888999@lid', fromMe: false },
  } as WAMessage);
  assert.equal(groupLidAttempt.isOwner, false);
  assert.equal(groupLidAttempt.matchedOwnerReason, 'NON_OWNER');

  const legitFromMe = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '628111111111@s.whatsapp.net', fromMe: true },
  } as WAMessage);
  assert.equal(legitFromMe.isOwner, true);
  assert.equal(legitFromMe.matchedOwnerReason, 'FROM_ME');

  const legitPairedLid = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '120363000001@g.us', participant: '9988776655@lid', fromMe: false },
  } as WAMessage);
  assert.equal(legitPairedLid.isOwner, true);
  assert.equal(legitPairedLid.matchedOwnerReason, 'PAIRED_DEVICE');
});

test('P0 Android: AndroidManifest omits location permissions and ProGuard targets com.cuyara.core classes', () => {
  const manifestPath = path.resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  assert.equal(manifest.includes('ACCESS_FINE_LOCATION'), false);
  assert.equal(manifest.includes('ACCESS_COARSE_LOCATION'), false);
  assert.equal(manifest.includes('BLUETOOTH_CONNECT'), true);
  assert.equal(manifest.includes('BLUETOOTH_SCAN'), true);

  const proguardPath = path.resolve(process.cwd(), 'android/app/proguard-rules.pro');
  const proguard = fs.readFileSync(proguardPath, 'utf8');
  assert.equal(proguard.includes('com.cuyara.lite'), false);
  assert.equal(proguard.includes('com.cuyara.core.bridge.AndroidBotBridgeHost'), true);
  assert.equal(proguard.includes('com.cuyara.core.bridge.SystemReliabilityBridge'), true);
  assert.equal(proguard.includes('com.cuyara.core.runtime.AndroidNativeMediaBridge'), true);
  assert.equal(proguard.includes('com.caoccao.javet.**'), true);
  assert.equal(proguard.includes('com.arthenica.ffmpegkit.**'), true);
});
