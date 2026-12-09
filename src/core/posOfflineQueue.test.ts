import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyOfflineSyncOutcomes,
  clearSyncedOfflinePosRecords,
  enqueueOfflinePosTransaction,
  loadOfflinePosQueue,
  removeOfflinePosRecord,
  resolveOfflinePosConflictAction,
  runOfflinePosQueueSync,
  saveOfflinePosQueue,
} from './posOfflineQueue.ts';

test('POS Offline Queue persists, deduplicates idempotencyKey, handles conflict & syncs cleanly', async () => {
  saveOfflinePosQueue([]);
  assert.equal(loadOfflinePosQueue().length, 0);

  const rec1 = enqueueOfflinePosTransaction(
    {
      clientTxId: 'pos_off_1',
      idempotencyKey: 'idem_off_1',
      storeId: 'store_main',
      customerName: 'Pembeli Offline 1',
      items: [{ productIdOrSku: 'KOPI-01', qty: 3 }],
      paymentMethod: 'CASH',
      paidAmount: 45000,
      cashTendered: 50000,
    },
    'Server offline'
  );
  assert.equal(rec1.syncStatus, 'PENDING');
  assert.equal(loadOfflinePosQueue().length, 1);

  // Re-enqueueing with same idempotencyKey replaces instead of duplicating
  enqueueOfflinePosTransaction({
    clientTxId: 'pos_off_1',
    idempotencyKey: 'idem_off_1',
    storeId: 'store_main',
    customerName: 'Pembeli Offline 1',
    items: [{ productIdOrSku: 'KOPI-01', qty: 3 }],
    paymentMethod: 'CASH',
    paidAmount: 45000,
  });
  assert.equal(loadOfflinePosQueue().length, 1);

  // Simulate CONFLICT outcome from server
  applyOfflineSyncOutcomes([
    {
      clientTxId: 'pos_off_1',
      idempotencyKey: 'idem_off_1',
      status: 'CONFLICT',
      conflictReason: 'Stok tersisa 2',
      conflictDetails: [{ sku: 'KOPI-01', name: 'Kopi Tubruk', requested: 3, available: 2 }],
    },
  ]);
  const conflicted = loadOfflinePosQueue()[0];
  assert.equal(conflicted.syncStatus, 'CONFLICT');
  assert.equal(conflicted.retryCount, 1);
  assert.equal(conflicted.conflictDetails?.[0].available, 2);

  // Choose ADJUST_QTY resolution -> moves back to PENDING with conflictResolution attached
  resolveOfflinePosConflictAction('pos_off_1', 'ADJUST_QTY');
  assert.equal(loadOfflinePosQueue()[0].syncStatus, 'PENDING');
  assert.equal(loadOfflinePosQueue()[0].conflictResolution, 'ADJUST_QTY');

  // Run batch sync dispatcher and verify SYNCED state & cleanup
  const syncRes = await runOfflinePosQueueSync(async (batch) => {
    assert.equal(batch.length, 1);
    assert.equal(batch[0].conflictResolution, 'ADJUST_QTY');
    return {
      syncedCount: 1,
      conflictCount: 0,
      duplicateCount: 0,
      outcomes: [
        {
          clientTxId: 'pos_off_1',
          idempotencyKey: 'idem_off_1',
          status: 'SYNCED',
          orderId: 'ord_1',
          orderCode: 'ORD-9991',
        },
      ],
    };
  });
  assert.equal(syncRes.syncedCount, 1);
  assert.equal(loadOfflinePosQueue()[0].syncStatus, 'SYNCED');
  assert.equal(loadOfflinePosQueue()[0].syncedOrderCode, 'ORD-9991');

  // Clear synced records and verify empty queue
  clearSyncedOfflinePosRecords();
  assert.equal(loadOfflinePosQueue().length, 0);

  // Verify FAILED retry fallback & remove
  enqueueOfflinePosTransaction({
    clientTxId: 'pos_off_2',
    idempotencyKey: 'idem_off_2',
    storeId: 'store_main',
    customerName: 'Pembeli Offline 2',
    items: [{ productIdOrSku: 'TEH-01', qty: 1 }],
    paymentMethod: 'QRIS',
    paidAmount: 10000,
  });
  await runOfflinePosQueueSync(async () => {
    throw new Error('ECONNREFUSED');
  });
  assert.equal(loadOfflinePosQueue()[0].syncStatus, 'FAILED');
  assert.match(loadOfflinePosQueue()[0].lastError ?? '', /ECONNREFUSED/);

  removeOfflinePosRecord('pos_off_2');
  assert.equal(loadOfflinePosQueue().length, 0);
});
