import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { StructuredBotLogger } from './logger.ts';
import { StoreManager } from './storeManager.ts';
import { BusinessPrinterEngine, sanitizeEscPosText, sendRawTcpBuffer } from './businessPrinterEngine.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
}

async function startMockTcpPrinterServer(): Promise<{
  port: number;
  receivedChunks: Buffer[];
  getCombinedBuffer: () => Buffer;
  close: () => Promise<void>;
}> {
  const receivedChunks: Buffer[] = [];
  const server = net.createServer((socket) => {
    socket.on('data', (chunk) => {
      receivedChunks.push(Buffer.from(chunk));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  return {
    port,
    receivedChunks,
    getCombinedBuffer: () => Buffer.concat(receivedChunks),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

test('CORE-PRINTER-01: ESC/POS 58mm/80mm/Custom rendering, XSS-safe A4 invoice, SSRF loopback blocking, LAN TCP dispatch, failure safety & reprint invariance', async () => {
  const dir = makeTempDir('cuyara-prt-');
  const mockPrinter = await startMockTcpPrinterServer();
  try {
    const logger = new StructuredBotLogger();
    const mgr = new StoreManager(dir, logger);
    const engine = mgr.getEngine();
    const printerEngine = new BusinessPrinterEngine(engine, logger, undefined, {
      sendTcp: async (resolvedIp, port, payload, timeoutMs) => {
        if (resolvedIp === '192.168.1.55') {
          return sendRawTcpBuffer('127.0.0.1', port, payload, timeoutMs);
        }
        return { ok: false, latencyMs: 1, error: 'connect ECONNREFUSED' };
      },
    });
    const store = engine.getActiveStore();
    const branch = engine.createStore({ name: 'Cabang Printer B', code: 'PRTB' }, 'owner', 'OWNER');

    // Sanitization & column formatting check
    assert.equal(sanitizeEscPosText('“Kopi — Arabika” ✓'), '"Kopi - Arabika" ?');

    engine.upsertProduct(
      {
        storeId: store.id,
        sku: 'PRT-LATTE',
        name: 'Kopi Susu Aren Spesial Kemasan Botol 500ml',
        category: 'Minuman',
        costPrice: 12_000,
        price: 25_000,
        stock: 10,
      },
      'owner',
      'OWNER'
    );

    const orderRes = engine.createOrder(
      {
        storeId: store.id,
        channel: 'POS',
        customerName: '<script>alert("xss")</script>Budi',
        customerPhone: '628123456789',
        items: [{ productIdOrSku: 'PRT-LATTE', qty: 2 }],
        paymentMethod: 'CASH',
        paidAmount: 50_000,
        cashTendered: 100_000,
      },
      'cashier1',
      'CASHIER'
    );
    const order = orderRes.order;
    const stockBeforePrint = engine.findProductByQuery('PRT-LATTE', store.id)?.stock;
    assert.equal(stockBeforePrint, 8);

    // Loopback TCP printer (127.0.0.1) MUST be rejected under P1 SSRF policy
    assert.throws(
      () =>
        printerEngine.upsertPrinter(
          {
            storeId: store.id,
            name: 'Blocked Loopback Printer',
            connectionType: 'TCP_LAN',
            tcpHost: '127.0.0.1',
            tcpPort: mockPrinter.port,
          },
          'owner',
          'OWNER'
        ),
      /diblokir/i
    );

    // Register RFC1918 LAN TCP printer (58mm, QR + autoCut + cashDrawer)
    const tcpPrinter = printerEngine.upsertPrinter(
      {
        storeId: store.id,
        name: 'Kasir TCP 58mm',
        connectionType: 'TCP_LAN',
        tcpHost: '192.168.1.55',
        tcpPort: mockPrinter.port,
        isDefault: true,
        template: {
          paperSize: '58MM',
          showOrderQr: true,
          autoCut: true,
          openCashDrawer: true,
          headerTitle: 'CUYARA COFFEE',
        },
      },
      'owner',
      'OWNER'
    );
    assert.equal(tcpPrinter.isDefault, true);

    // SSRF / dangerous IP & port rejection
    assert.throws(
      () =>
        printerEngine.upsertPrinter(
          {
            storeId: store.id,
            name: 'Bad SSRF Printer',
            connectionType: 'TCP_LAN',
            tcpHost: '169.254.169.254',
            tcpPort: 9100,
          },
          'owner',
          'OWNER'
        ),
      /diblokir|tidak valid/i
    );
    assert.throws(
      () =>
        printerEngine.upsertPrinter(
          {
            storeId: store.id,
            name: 'Bad Port Printer',
            connectionType: 'TCP_LAN',
            tcpHost: '192.168.1.55',
            tcpPort: 22,
          },
          'owner',
          'OWNER'
        ),
      /diblokir/i
    );

    // Preview 58mm, 80mm, Custom & XSS-escaped A4 HTML
    const prev58 = printerEngine.previewInvoice(
      { storeId: store.id, orderIdOrCode: order.orderCode, paperSize: '58MM' },
      'CASHIER'
    );
    assert.equal(prev58.columns, 32);
    assert.ok(prev58.receiptText.split('\n').every((l) => l.length <= 32));
    assert.ok(!prev58.a4Html.includes('<script>alert'));
    assert.ok(prev58.a4Html.includes('&lt;script&gt;alert'));

    const prev80 = printerEngine.previewInvoice(
      { storeId: store.id, orderIdOrCode: order.orderCode, paperSize: '80MM' },
      'CASHIER'
    );
    assert.equal(prev80.columns, 48);

    const prevCustom = printerEngine.previewInvoice(
      {
        storeId: store.id,
        orderIdOrCode: order.orderCode,
        paperSize: 'CUSTOM',
        templateOverride: { customColumns: 24 },
      },
      'CASHIER'
    );
    assert.equal(prevCustom.columns, 24);
    assert.ok(prevCustom.receiptText.split('\n').every((l) => l.length <= 24));

    // Dispatch real TCP ESC/POS print job (transport DI maps 192.168.1.55 to mockPrinter)
    const txBefore = engine.getCenterSnapshot(store.id).transactions.length;
    const ordersBefore = engine.getCenterSnapshot(store.id).orders.length;

    const dispatchOut = await printerEngine.dispatchPrintJob(
      {
        storeId: store.id,
        printerId: tcpPrinter.id,
        orderIdOrCode: order.orderCode,
      },
      'cashier1',
      'CASHIER'
    );
    assert.equal(dispatchOut.job.status, 'PRINTED');
    assert.equal(dispatchOut.printer.status, 'ONLINE');

    // Wait briefly for loopback socket flush
    await new Promise((r) => setTimeout(r, 80));
    const rawBytes = mockPrinter.getCombinedBuffer();
    assert.ok(rawBytes.includes(Buffer.from([0x1b, 0x40])), 'Missing ESC @ reset');
    assert.ok(rawBytes.includes(Buffer.from([0x1d, 0x28, 0x6b])), 'Missing GS ( k QR command');
    assert.ok(rawBytes.includes(Buffer.from([0x1d, 0x56, 0x42, 0x00])), 'Missing auto-cut command');
    assert.ok(rawBytes.includes(Buffer.from([0x1b, 0x70, 0x00])), 'Missing cash drawer kick');
    assert.ok(rawBytes.toString('ascii').includes(order.orderCode));

    // Reprint must mark [REPRINT] and NOT alter stock, orders, or transactions
    const reprintOut = await printerEngine.dispatchPrintJob(
      {
        storeId: store.id,
        printerId: tcpPrinter.id,
        orderIdOrCode: order.orderCode,
        isReprint: true,
      },
      'cashier1',
      'CASHIER'
    );
    assert.equal(reprintOut.job.isReprint, true);
    assert.match(reprintOut.job.receiptTextPreview, /\[REPRINT/i);
    assert.equal(engine.findProductByQuery('PRT-LATTE', store.id)?.stock, stockBeforePrint);
    assert.equal(engine.getCenterSnapshot(store.id).orders.length, ordersBefore);
    assert.equal(engine.getCenterSnapshot(store.id).transactions.length, txBefore);

    // Cross-store isolation: Store B cannot use Store A printer
    await assert.rejects(
      () =>
        printerEngine.dispatchPrintJob(
          { storeId: branch.id, printerId: tcpPrinter.id, orderIdOrCode: order.orderCode },
          'owner',
          'OWNER'
        ),
      /bukan milik toko|akses ditolak|tidak ditemukan/i
    );

    // Unreachable LAN TCP port: records FAILED gracefully without throwing or corrupting order/stock
    const deadPrinter = printerEngine.upsertPrinter(
      {
        storeId: store.id,
        name: 'Offline TCP Printer',
        connectionType: 'TCP_LAN',
        tcpHost: '192.168.1.250',
        tcpPort: 9100,
      },
      'owner',
      'OWNER'
    );
    const failedJob = await printerEngine.dispatchPrintJob(
      { storeId: store.id, printerId: deadPrinter.id, orderIdOrCode: order.orderCode },
      'cashier1',
      'CASHIER'
    );
    assert.equal(failedJob.job.status, 'FAILED');
    assert.ok(failedJob.job.lastError);
    assert.equal(failedJob.printer.status, 'ERROR');
    assert.equal(engine.findProductByQuery('PRT-LATTE', store.id)?.stock, stockBeforePrint);
  } finally {
    await mockPrinter.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-PRINTER-02: HTTP /api/business/printers/* RBAC enforcement, loopback SSRF rejection & Bluetooth ack flow', async () => {
  const dir = makeTempDir('cuyara-prt-http-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '0',
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const base = `http://127.0.0.1:${handle.port}`;
      const baseHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };
      try {
        const snapRes = await fetch(`${base}/api/business/snapshot`, { headers: baseHeaders });
        const snap = (await snapRes.json()) as { activeStoreId: string };
        const storeId = snap.activeStoreId;

        // 1. AUDITOR blocked from printer:manage (403)
        const auditorCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'AUDITOR' },
          body: JSON.stringify({
            storeId,
            name: 'Denied Printer',
            connectionType: 'SYSTEM_PDF',
          }),
        });
        assert.equal(auditorCreateRes.status, 403);

        // 2. CASHIER blocked from printer:manage (403)
        const cashierCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'CASHIER' },
          body: JSON.stringify({
            storeId,
            name: 'Denied Cashier Printer',
            connectionType: 'SYSTEM_PDF',
          }),
        });
        assert.equal(cashierCreateRes.status, 403);

        // 3. OWNER blocked from registering loopback TCP printer (400 SSRF rejection)
        const loopbackCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId,
            name: 'Blocked Loopback TCP',
            connectionType: 'TCP_LAN',
            tcpHost: '127.0.0.1',
            tcpPort: 9100,
          }),
        });
        assert.equal(loopbackCreateRes.status, 400);

        // 4. OWNER creates RFC1918 TCP printer, SYSTEM_PDF printer & Bluetooth SPP printer
        const tcpCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId,
            name: 'Kasir LAN TCP',
            connectionType: 'TCP_LAN',
            tcpHost: '192.168.1.55',
            tcpPort: 9100,
          }),
        });
        assert.equal(tcpCreateRes.status, 200);
        const tcpData = (await tcpCreateRes.json()) as { printer: { id: string } };

        const pdfCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId,
            name: 'A4 System PDF',
            connectionType: 'SYSTEM_PDF',
            isDefault: true,
          }),
        });
        assert.equal(pdfCreateRes.status, 200);
        const pdfData = (await pdfCreateRes.json()) as { printer: { id: string } };

        const btCreateRes = await fetch(`${base}/api/business/printers`, {
          method: 'POST',
          headers: { ...baseHeaders, 'x-business-role': 'OWNER' },
          body: JSON.stringify({
            storeId,
            name: 'Portable BT 58mm',
            connectionType: 'BLUETOOTH_SPP',
            bluetoothAddress: '00:11:22:33:44:55',
            bluetoothName: 'RPP02N',
          }),
        });
        assert.equal(btCreateRes.status, 200);
        const btData = (await btCreateRes.json()) as { printer: { id: string } };

        // 5. Test connection on SYSTEM_PDF printer returns ONLINE
        const connRes = await fetch(
          `${base}/api/business/printers/${encodeURIComponent(pdfData.printer.id)}/test-connection`,
          {
            method: 'POST',
            headers: { ...baseHeaders, 'x-business-role': 'CASHIER' },
            body: JSON.stringify({ storeId }),
          }
        );
        assert.equal(connRes.status, 200);
        const connJson = (await connRes.json()) as { ok: boolean; printer: { status: string } };
        assert.equal(connJson.ok, true);
        assert.equal(connJson.printer.status, 'ONLINE');

        // 6. AUDITOR blocked from printer:print (403)
        const auditorPrintRes = await fetch(
          `${base}/api/business/printers/${encodeURIComponent(tcpData.printer.id)}/test-print`,
          {
            method: 'POST',
            headers: { ...baseHeaders, 'x-business-role': 'AUDITOR' },
            body: JSON.stringify({ storeId }),
          }
        );
        assert.equal(auditorPrintRes.status, 403);

        // 7. CASHIER permitted to test-print Bluetooth job (QUEUED) & acknowledge native completion (/ack)
        const btPrintRes = await fetch(
          `${base}/api/business/printers/${encodeURIComponent(btData.printer.id)}/test-print`,
          {
            method: 'POST',
            headers: { ...baseHeaders, 'x-business-role': 'CASHIER' },
            body: JSON.stringify({ storeId }),
          }
        );
        assert.equal(btPrintRes.status, 200);
        const btPrintJson = (await btPrintRes.json()) as {
          job: { id: string; status: string; escposBase64?: string };
        };
        assert.equal(btPrintJson.job.status, 'QUEUED');
        assert.ok(btPrintJson.job.escposBase64 && btPrintJson.job.escposBase64.length > 10);

        const ackRes = await fetch(
          `${base}/api/business/printers/jobs/${encodeURIComponent(btPrintJson.job.id)}/ack`,
          {
            method: 'POST',
            headers: { ...baseHeaders, 'x-business-role': 'CASHIER' },
            body: JSON.stringify({ storeId, success: true }),
          }
        );
        assert.equal(ackRes.status, 200);
        const ackJson = (await ackRes.json()) as { job: { status: string } };
        assert.equal(ackJson.job.status, 'PRINTED');
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});
