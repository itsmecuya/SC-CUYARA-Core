import type {
  BusinessCenterSnapshot,
  InvoiceRenderPayload,
  PrintJobKind,
  PrintJobRecord,
  PrinterProfile,
} from '../../core/businessTypes';
import { controlApiClient } from '../../core/controlApiClient';
import { nativePrinterBridge, printHtmlViaHiddenIframe } from '../../core/nativePrinterBridge';

export interface DispatchedPrintOutcome {
  job: PrintJobRecord;
  printer: PrinterProfile;
  invoice?: InvoiceRenderPayload;
  snapshot: BusinessCenterSnapshot;
  message: string;
  ok: boolean;
}

/**
 * Mengirim print job ke server BusinessPrinterEngine, lalu melanjutkan handoff
 * ke Bluetooth Classic SPP (Android native bridge) atau hidden-iframe PDF A4 bila diperlukan.
 */
export async function executePrinterDispatchWithBridge(input: {
  storeId?: string;
  printerId?: string;
  orderIdOrCode?: string;
  kind?: PrintJobKind;
  isReprint?: boolean;
  copies?: number;
}): Promise<DispatchedPrintOutcome> {
  const res = await controlApiClient.printBusinessReceipt(input);
  let { job, printer, snapshot } = res;
  const { invoice } = res;

  if (printer.connectionType === 'BLUETOOTH_SPP') {
    if (!job.escposBase64) {
      return {
        job,
        printer,
        invoice,
        snapshot,
        ok: false,
        message: 'Payload ESC/POS tidak tersedia untuk dicetak ke Bluetooth printer.',
      };
    }

    if (!nativePrinterBridge.isAvailable()) {
      const ack = await controlApiClient.ackBusinessPrintJob(job.id, {
        storeId: printer.storeId,
        success: false,
        error:
          'Browser PC/LAN tidak mendukung Bluetooth Classic SPP secara langsung. Cetak ulang dari aplikasi Android CUYARA Core atau gunakan printer TCP/LAN / PDF A4.',
      });
      return {
        job: ack.job,
        printer: ack.printer ?? printer,
        invoice,
        snapshot: ack.snapshot,
        ok: false,
        message:
          'Antrean Bluetooth disimpan. Browser web tidak memiliki akses Bluetooth SPP native—buka dari APK Android untuk mencetak langsung atau gunakan printer TCP/LAN.',
      };
    }

    try {
      const btRes = await nativePrinterBridge.printBluetoothEscPos(
        printer.bluetoothAddress || '',
        job.escposBase64
      );
      const ack = await controlApiClient.ackBusinessPrintJob(job.id, {
        storeId: printer.storeId,
        success: true,
      });
      job = ack.job;
      printer = ack.printer ?? printer;
      snapshot = ack.snapshot;
      return {
        job,
        printer,
        invoice,
        snapshot,
        ok: true,
        message: `Struk terkirim ke ${printer.name} (${btRes.bytesSent ?? 0} B, ${btRes.latencyMs ?? 0} ms).`,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gagal mencetak lewat Bluetooth SPP.';
      const ack = await controlApiClient.ackBusinessPrintJob(job.id, {
        storeId: printer.storeId,
        success: false,
        error: errMsg,
      });
      return {
        job: ack.job,
        printer: ack.printer ?? printer,
        invoice,
        snapshot: ack.snapshot,
        ok: false,
        message: errMsg,
      };
    }
  }

  if (printer.connectionType === 'SYSTEM_PDF') {
    if (invoice?.a4Html) {
      try {
        await printHtmlViaHiddenIframe(invoice.a4Html);
        const ack = await controlApiClient.ackBusinessPrintJob(job.id, {
          storeId: printer.storeId,
          success: true,
        });
        job = ack.job;
        printer = ack.printer ?? printer;
        snapshot = ack.snapshot;
        return {
          job,
          printer,
          invoice,
          snapshot,
          ok: true,
          message: `Dialog cetak PDF/A4 dibuka untuk ${invoice.orderCode}.`,
        };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Gagal membuka dialog cetak sistem.';
        const ack = await controlApiClient.ackBusinessPrintJob(job.id, {
          storeId: printer.storeId,
          success: false,
          error: errMsg,
        });
        return {
          job: ack.job,
          printer: ack.printer ?? printer,
          invoice,
          snapshot: ack.snapshot,
          ok: false,
          message: errMsg,
        };
      }
    }
  }

  if (job.status === 'FAILED') {
    return {
      job,
      printer,
      invoice,
      snapshot,
      ok: false,
      message: job.lastError || `Gagal mencetak ke ${printer.name}.`,
    };
  }

  return {
    job,
    printer,
    invoice,
    snapshot,
    ok: true,
    message: `Struk berhasil dikirim ke ${printer.name} (${job.status}).`,
  };
}

export async function retryPrintJobWithBridge(
  job: PrintJobRecord,
  printer: PrinterProfile | undefined
): Promise<DispatchedPrintOutcome> {
  const res = await controlApiClient.retryBusinessPrintJob(job.id, job.storeId);
  let nextJob = res.job;
  let nextPrinter = res.printer ?? printer;
  let nextSnapshot = res.snapshot;

  if (nextPrinter.connectionType === 'BLUETOOTH_SPP' && nextJob.escposBase64) {
    if (!nativePrinterBridge.isAvailable()) {
      const ack = await controlApiClient.ackBusinessPrintJob(nextJob.id, {
        storeId: nextPrinter.storeId,
        success: false,
        error: 'Bluetooth SPP memerlukan aplikasi Android CUYARA Core.',
      });
      return {
        job: ack.job,
        printer: ack.printer ?? nextPrinter,
        snapshot: ack.snapshot,
        ok: false,
        message: 'Retry Bluetooth hanya dapat dijalankan dari aplikasi Android native.',
      };
    }
    try {
      const btRes = await nativePrinterBridge.printBluetoothEscPos(
        nextPrinter.bluetoothAddress || '',
        nextJob.escposBase64
      );
      const ack = await controlApiClient.ackBusinessPrintJob(nextJob.id, {
        storeId: nextPrinter.storeId,
        success: true,
      });
      nextJob = ack.job;
      nextPrinter = ack.printer ?? nextPrinter;
      nextSnapshot = ack.snapshot;
      return {
        job: nextJob,
        printer: nextPrinter,
        snapshot: nextSnapshot,
        ok: true,
        message: `Cetak ulang berhasil ke ${nextPrinter.name} (${btRes.bytesSent ?? 0} B).`,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gagal retry Bluetooth printer.';
      const ack = await controlApiClient.ackBusinessPrintJob(nextJob.id, {
        storeId: nextPrinter.storeId,
        success: false,
        error: errMsg,
      });
      return {
        job: ack.job,
        printer: ack.printer ?? nextPrinter,
        snapshot: ack.snapshot,
        ok: false,
        message: errMsg,
      };
    }
  }

  return {
    job: nextJob,
    printer: nextPrinter,
    snapshot: nextSnapshot,
    ok: nextJob.status === 'PRINTED' || nextJob.status === 'SENT_TO_DEVICE',
    message:
      nextJob.status === 'FAILED'
        ? nextJob.lastError || 'Cetak ulang gagal.'
        : `Job cetak ulang ${nextJob.id} -> ${nextJob.status}.`,
  };
}
