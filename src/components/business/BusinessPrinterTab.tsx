import React, { useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Eye,
  FileText,
  Network,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  BusinessCenterSnapshot,
  BusinessRole,
  InvoiceRenderPayload,
  PrintJobRecord,
  PrinterConnectionType,
  PrinterPaperSize,
  PrinterProfile,
  PrinterTemplateConfig,
} from '../../core/businessTypes';
import { hasBusinessPermission } from '../../core/businessTypes';
import { controlApiClient } from '../../core/controlApiClient';
import {
  nativePrinterBridge,
  printHtmlViaHiddenIframe,
  type NativePrinterCapabilities,
  type PairedBluetoothPrinterDevice,
} from '../../core/nativePrinterBridge';
import { downloadTextFile, formatDateTimeId, type BusinessConfirmRequest } from './BusinessFormatters';
import { executePrinterDispatchWithBridge, retryPrintJobWithBridge } from './printerDispatchHelper';

interface BusinessPrinterTabProps {
  snapshot: BusinessCenterSnapshot;
  activeRole: BusinessRole;
  onSnapshotUpdated: (snap: BusinessCenterSnapshot) => void;
  onRequestConfirm: (req: BusinessConfirmRequest) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const DEFAULT_FORM_TEMPLATE: PrinterTemplateConfig = {
  paperSize: '58MM',
  customColumns: 32,
  showLogoText: true,
  headerTitle: '',
  headerSubtitle: '',
  footerText: 'Terima kasih telah berbelanja!',
  showOrderQr: true,
  showCashierName: true,
  showCustomerInfo: true,
  autoCut: true,
  openCashDrawer: false,
  feedLinesAfter: 3,
  marginCols: 0,
};

export const BusinessPrinterTab: React.FC<BusinessPrinterTabProps> = ({
  snapshot,
  activeRole,
  onSnapshotUpdated,
  onRequestConfirm,
  onNotify,
  onError,
}) => {
  const activeStore =
    snapshot.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot.stores[0];

  const canManage = hasBusinessPermission(activeRole, 'printer:manage');
  const canPrint = hasBusinessPermission(activeRole, 'printer:print');

  const storePrinters = useMemo(
    () => (snapshot.printers ?? []).filter((p) => p.storeId === activeStore?.id),
    [snapshot.printers, activeStore?.id]
  );
  const storeOrders = useMemo(
    () => (snapshot.orders ?? []).filter((o) => o.storeId === activeStore?.id),
    [snapshot.orders, activeStore?.id]
  );
  const storeJobs = useMemo(
    () => (snapshot.printJobs ?? []).filter((j) => j.storeId === activeStore?.id),
    [snapshot.printJobs, activeStore?.id]
  );

  // Native Bluetooth Capabilities
  const [nativeCaps, setNativeCaps] = useState<NativePrinterCapabilities | null>(null);
  const [pairedBtDevices, setPairedBtDevices] = useState<PairedBluetoothPrinterDevice[]>([]);
  const [scanningBt, setScanningBt] = useState(false);

  // Printer Form State
  const [editingId, setEditingId] = useState<string>('');
  const [printerName, setPrinterName] = useState('Printer Kasir Utama');
  const [connType, setConnType] = useState<PrinterConnectionType>('TCP_LAN');
  const [btAddress, setBtAddress] = useState('');
  const [btName, setBtName] = useState('');
  const [tcpHost, setTcpHost] = useState('192.168.1.100');
  const [tcpPort, setTcpPort] = useState('9100');
  const [isDefault, setIsDefault] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [template, setTemplate] = useState<PrinterTemplateConfig>(() => ({
    ...DEFAULT_FORM_TEMPLATE,
    headerTitle: activeStore?.name || '',
    headerSubtitle: activeStore?.tagline || '',
    footerText: activeStore?.settings.receiptFooter || DEFAULT_FORM_TEMPLATE.footerText,
  }));

  // Preview & Print Center State
  const [selectedOrderCode, setSelectedOrderCode] = useState<string>(
    storeOrders[0]?.orderCode || ''
  );
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>(
    storePrinters.find((p) => p.isDefault)?.id || storePrinters[0]?.id || ''
  );
  const [previewPaper, setPreviewPaper] = useState<PrinterPaperSize>('58MM');
  const [previewReprint, setPreviewReprint] = useState(false);
  const [previewMode, setPreviewMode] = useState<'THERMAL' | 'A4'>('THERMAL');
  const [previewData, setPreviewData] = useState<InvoiceRenderPayload | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void nativePrinterBridge
      .getCapabilities()
      .then((caps) => {
        if (active) setNativeCaps(caps);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedOrderCode && storeOrders.length > 0) {
      setSelectedOrderCode(storeOrders[0].orderCode);
    }
  }, [selectedOrderCode, storeOrders]);

  useEffect(() => {
    if (!selectedPrinterId && storePrinters.length > 0) {
      setSelectedPrinterId(storePrinters.find((p) => p.isDefault)?.id || storePrinters[0].id);
    }
  }, [selectedPrinterId, storePrinters]);

  const loadPrinterForm = (p: PrinterProfile) => {
    setEditingId(p.id);
    setPrinterName(p.name);
    setConnType(p.connectionType);
    setBtAddress(p.bluetoothAddress || '');
    setBtName(p.bluetoothName || '');
    setTcpHost(p.tcpHost || '192.168.1.100');
    setTcpPort(String(p.tcpPort ?? 9100));
    setIsDefault(p.isDefault);
    setEnabled(p.enabled);
    setTemplate({
      ...DEFAULT_FORM_TEMPLATE,
      ...p.template,
    });
  };

  const resetPrinterForm = () => {
    setEditingId('');
    setPrinterName('Printer Thermal Baru');
    setConnType(nativePrinterBridge.isAvailable() ? 'BLUETOOTH_SPP' : 'TCP_LAN');
    setBtAddress('');
    setBtName('');
    setTcpHost('192.168.1.100');
    setTcpPort('9100');
    setIsDefault(storePrinters.length === 0);
    setEnabled(true);
    setTemplate({
      ...DEFAULT_FORM_TEMPLATE,
      headerTitle: activeStore?.name || '',
      headerSubtitle: activeStore?.tagline || '',
      footerText: activeStore?.settings.receiptFooter || DEFAULT_FORM_TEMPLATE.footerText,
    });
  };

  const handleScanPairedBluetooth = async () => {
    setScanningBt(true);
    try {
      const devices = await nativePrinterBridge.listPairedBluetoothPrinters();
      setPairedBtDevices(devices);
      if (devices.length === 0) {
        onNotify(
          'Tidak ada perangkat Bluetooth terpasang (paired). Pasangkan printer thermal lewat Pengaturan Bluetooth Android terlebih dahulu.'
        );
      } else {
        onNotify(`Ditemukan ${devices.length} perangkat Bluetooth terpasang.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memindai perangkat Bluetooth.';
      onError(msg);
    } finally {
      setScanningBt(false);
    }
  };

  const handleSavePrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !canManage) return;
    setBusy(true);
    try {
      const res = await controlApiClient.upsertBusinessPrinter({
        id: editingId || undefined,
        storeId: activeStore.id,
        name: printerName.trim(),
        connectionType: connType,
        bluetoothAddress: connType === 'BLUETOOTH_SPP' ? btAddress.trim() : undefined,
        bluetoothName: connType === 'BLUETOOTH_SPP' ? btName.trim() : undefined,
        tcpHost: connType === 'TCP_LAN' ? tcpHost.trim() : undefined,
        tcpPort: connType === 'TCP_LAN' ? Number(tcpPort || 9100) : undefined,
        isDefault,
        enabled,
        template,
      });
      onSnapshotUpdated(res.snapshot);
      setSelectedPrinterId(res.printer.id);
      setEditingId(res.printer.id);
      onNotify(`Profil printer "${res.printer.name}" disimpan.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan profil printer.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestConnection = async (printer: PrinterProfile) => {
    setBusy(true);
    try {
      const res = await controlApiClient.testBusinessPrinterConnection(printer.id, printer.storeId);
      onSnapshotUpdated(res.snapshot);
      if (res.requiresNativeBridge && printer.connectionType === 'BLUETOOTH_SPP') {
        if (!nativePrinterBridge.isAvailable()) {
          onError(
            'Uji soket Bluetooth SPP hanya tersedia saat dijalankan di APK Android CUYARA Core.'
          );
          return;
        }
        const btTest = await nativePrinterBridge.testBluetoothPrinter(printer.bluetoothAddress || '');
        onNotify(
          `Bluetooth "${btTest.name || btTest.address}" terhubung (${btTest.latencyMs} ms).`
        );
        return;
      }
      if (res.ok) {
        onNotify(res.message);
      } else {
        onError(res.message);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Uji koneksi printer gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestPrint = async (printer: PrinterProfile) => {
    if (!canPrint) return;
    setBusy(true);
    try {
      const res = await controlApiClient.testPrintBusinessPrinter(printer.id, printer.storeId);
      onSnapshotUpdated(res.snapshot);
      if (printer.connectionType === 'BLUETOOTH_SPP' && res.job.escposBase64) {
        if (!nativePrinterBridge.isAvailable()) {
          await controlApiClient.ackBusinessPrintJob(res.job.id, {
            storeId: printer.storeId,
            success: false,
            error: 'Test print Bluetooth memerlukan Android native bridge.',
          });
          onError('Test print Bluetooth membutuhkan aplikasi Android CUYARA Core.');
          return;
        }
        const btRes = await nativePrinterBridge.printBluetoothEscPos(
          printer.bluetoothAddress || '',
          res.job.escposBase64
        );
        const ack = await controlApiClient.ackBusinessPrintJob(res.job.id, {
          storeId: printer.storeId,
          success: true,
        });
        onSnapshotUpdated(ack.snapshot);
        onNotify(
          `Test print Bluetooth terkirim ke ${printer.name} (${btRes.bytesSent ?? 0} B).`
        );
        return;
      }

      if (res.job.status === 'FAILED') {
        onError(res.job.lastError || `Test print gagal ke ${printer.name}.`);
      } else {
        onNotify(`Test print dikirim ke ${printer.name} (${res.job.status}).`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menjalankan test print.');
    } finally {
      setBusy(false);
    }
  };

  const handleGeneratePreview = async () => {
    if (!activeStore || !selectedOrderCode) {
      onError('Pilih order terlebih dahulu untuk membuat pratinjau struk/invoice.');
      return;
    }
    setBusy(true);
    try {
      const payload = await controlApiClient.previewBusinessInvoice({
        storeId: activeStore.id,
        orderIdOrCode: selectedOrderCode,
        printerId: selectedPrinterId || undefined,
        paperSize: previewPaper,
        isReprint: previewReprint,
        templateOverride: template,
      });
      setPreviewData(payload);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat pratinjau invoice.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintSelectedOrder = async () => {
    if (!activeStore || !selectedOrderCode || !canPrint) return;
    setBusy(true);
    try {
      const outcome = await executePrinterDispatchWithBridge({
        storeId: activeStore.id,
        printerId: selectedPrinterId || undefined,
        orderIdOrCode: selectedOrderCode,
        kind: previewPaper === 'A4' ? 'A4_INVOICE' : 'ORDER_RECEIPT',
        isReprint: previewReprint,
      });
      onSnapshotUpdated(outcome.snapshot);
      if (outcome.invoice) setPreviewData(outcome.invoice);
      if (outcome.ok) {
        onNotify(outcome.message);
      } else {
        onError(outcome.message);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencetak pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryJob = async (job: PrintJobRecord) => {
    if (!canPrint) return;
    setBusy(true);
    try {
      const printer = storePrinters.find((p) => p.id === job.printerId);
      const outcome = await retryPrintJobWithBridge(job, printer);
      onSnapshotUpdated(outcome.snapshot);
      if (outcome.ok) {
        onNotify(outcome.message);
      } else {
        onError(outcome.message);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengulang antrean cetak.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Hardware Bridge & Capabilities Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Printer className="h-4 w-4 text-[#10B981]" />
            Printer Thermal ESC/POS &amp; Invoice A4 — {activeStore?.name}
          </h3>
          <p className="text-xs text-slate-400">
            Mendukung printer Bluetooth Classic SPP (Android), LAN/WiFi ESC/POS (TCP 9100), serta Invoice A4 PDF via dialog cetak sistem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {nativeCaps?.isAndroidNative ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
              <Bluetooth className="h-3.5 w-3.5" />
              Bridge Bluetooth Android Aktif
              {!nativeCaps.bluetoothEnabled && ' (BT Mati)'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-cyan-300">
              <Network className="h-3.5 w-3.5" />
              Mode Web/LAN: TCP 9100 &amp; PDF A4 Aktif
            </span>
          )}
          <button
            type="button"
            onClick={resetPrinterForm}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 hover:border-[#10B981]"
          >
            <Plus className="h-3.5 w-3.5 text-[#10B981]" />
            Printer Baru
          </button>
        </div>
      </div>

      {/* Main Grid: Printer Profile Editor + Saved Printers List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleSavePrinter}
          className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-6"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white">
              {editingId ? 'Edit Profil Printer' : 'Tambah Profil Printer'}
            </h4>
            {!canManage && (
              <span className="text-[11px] text-amber-300">
                Peran {activeRole} hanya dapat melihat/mencetak.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              required
              value={printerName}
              onChange={(e) => setPrinterName(e.target.value)}
              placeholder="Nama printer (mis. Kasir 58mm)"
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            />
            <select
              value={connType}
              onChange={(e) => setConnType(e.target.value as PrinterConnectionType)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              <option value="TCP_LAN">LAN / WiFi ESC/POS (TCP 9100)</option>
              <option value="BLUETOOTH_SPP">Bluetooth Classic SPP (Android)</option>
              <option value="SYSTEM_PDF">System Print / PDF A4</option>
            </select>
          </div>

          {connType === 'TCP_LAN' && (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] text-slate-400">IP / Host Printer LAN</label>
                <input
                  type="text"
                  required
                  value={tcpHost}
                  onChange={(e) => setTcpHost(e.target.value)}
                  placeholder="192.168.1.100"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Port TCP</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={tcpPort}
                  onChange={(e) => setTcpPort(e.target.value)}
                  placeholder="9100"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          )}

          {connType === 'BLUETOOTH_SPP' && (
            <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-300">
                  Pilih perangkat Bluetooth Classic yang sudah dipair di Android:
                </span>
                <button
                  type="button"
                  disabled={scanningBt}
                  onClick={handleScanPairedBluetooth}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
                >
                  <Bluetooth className="h-3 w-3" />
                  {scanningBt ? 'Memindai...' : 'Pindai Bluetooth Terpasang'}
                </button>
              </div>

              {pairedBtDevices.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {pairedBtDevices.map((dev) => (
                    <button
                      key={dev.address}
                      type="button"
                      onClick={() => {
                        setBtAddress(dev.address);
                        setBtName(dev.name);
                        if (!printerName || printerName === 'Printer Thermal Baru') {
                          setPrinterName(dev.name || 'BT Thermal');
                        }
                      }}
                      className={`rounded border px-2 py-1 text-[11px] ${
                        btAddress === dev.address
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E293B] bg-[#070B12] text-slate-300'
                      }`}
                    >
                      {dev.name} ({dev.address})
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={btAddress}
                  onChange={(e) => setBtAddress(e.target.value.toUpperCase())}
                  placeholder="MAC Address (XX:XX:XX:XX:XX:XX)"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 font-mono text-xs text-white"
                />
                <input
                  type="text"
                  value={btName}
                  onChange={(e) => setBtName(e.target.value)}
                  placeholder="Nama perangkat BT (opsional)"
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          )}

          {/* Paper & ESC/POS Template Settings */}
          <div className="space-y-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3">
            <div className="text-xs font-semibold text-slate-200">Template Kertas &amp; Layout</div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Ukuran Kertas</label>
                <select
                  value={template.paperSize}
                  onChange={(e) =>
                    setTemplate((t) => ({ ...t, paperSize: e.target.value as PrinterPaperSize }))
                  }
                  className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-xs text-white"
                >
                  <option value="58MM">58mm (32 kol)</option>
                  <option value="80MM">80mm (48 kol)</option>
                  <option value="CUSTOM">Custom Kolom</option>
                  <option value="A4">Invoice A4</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Kolom Custom</label>
                <input
                  type="number"
                  min={20}
                  max={64}
                  disabled={template.paperSize !== 'CUSTOM'}
                  value={template.customColumns ?? 32}
                  onChange={(e) =>
                    setTemplate((t) => ({ ...t, customColumns: Number(e.target.value || 32) }))
                  }
                  className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-xs text-white disabled:opacity-40"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Margin / Feed</label>
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={template.marginCols}
                    onChange={(e) =>
                      setTemplate((t) => ({ ...t, marginCols: Number(e.target.value || 0) }))
                    }
                    title="Margin kiri (spasi)"
                    className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={template.feedLinesAfter}
                    onChange={(e) =>
                      setTemplate((t) => ({ ...t, feedLinesAfter: Number(e.target.value || 3) }))
                    }
                    title="Baris feed setelah struk"
                    className="w-full rounded border border-[#1E293B] bg-[#070B12] px-2 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={template.headerTitle ?? ''}
                onChange={(e) => setTemplate((t) => ({ ...t, headerTitle: e.target.value }))}
                placeholder="Judul Header Struk (default nama toko)"
                className="rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={template.headerSubtitle ?? ''}
                onChange={(e) => setTemplate((t) => ({ ...t, headerSubtitle: e.target.value }))}
                placeholder="Subjudul / Tagline"
                className="rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={template.footerText ?? ''}
                onChange={(e) => setTemplate((t) => ({ ...t, footerText: e.target.value }))}
                placeholder="Teks footer struk"
                className="col-span-2 rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 sm:grid-cols-3">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={template.showOrderQr}
                  onChange={(e) => setTemplate((t) => ({ ...t, showOrderQr: e.target.checked }))}
                />
                Cetak QR Order
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={template.showCashierName}
                  onChange={(e) => setTemplate((t) => ({ ...t, showCashierName: e.target.checked }))}
                />
                Nama Kasir
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={template.showCustomerInfo}
                  onChange={(e) => setTemplate((t) => ({ ...t, showCustomerInfo: e.target.checked }))}
                />
                Info Pelanggan
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={template.autoCut}
                  onChange={(e) => setTemplate((t) => ({ ...t, autoCut: e.target.checked }))}
                />
                Auto-Cut Kertas
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={template.openCashDrawer}
                  onChange={(e) => setTemplate((t) => ({ ...t, openCashDrawer: e.target.checked }))}
                />
                Buka Laci Kasir
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                />
                Jadikan Default
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Aktifkan Printer Ini
            </label>
            <button
              type="submit"
              disabled={busy || !canManage}
              className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-40"
            >
              {editingId ? 'Simpan Perubahan Printer' : 'Simpan Profil Printer'}
            </button>
          </div>
        </form>

        {/* Right: Configured Printers List */}
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-6">
          <h4 className="text-sm font-semibold text-white">
            Daftar Printer Toko ({storePrinters.length})
          </h4>
          {storePrinters.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
              Belum ada profil printer di toko ini. Tambahkan printer Bluetooth, TCP/LAN 9100, atau PDF A4 di sebelah kiri.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto">
              {storePrinters.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <span>{p.name}</span>
                        {p.isDefault && (
                          <span className="rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] text-[#34D399]">
                            DEFAULT
                          </span>
                        )}
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] ${
                            p.status === 'ONLINE'
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : p.status === 'ERROR' || p.status === 'OFFLINE'
                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                : 'border-slate-600 bg-slate-800 text-slate-300'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {p.connectionType === 'TCP_LAN'
                          ? `TCP LAN: ${p.tcpHost}:${p.tcpPort ?? 9100}`
                          : p.connectionType === 'BLUETOOTH_SPP'
                            ? `Bluetooth SPP: ${p.bluetoothAddress}${p.bluetoothName ? ` (${p.bluetoothName})` : ''}`
                            : 'System PDF / A4 Print'}
                        {' · '}Kertas {p.template.paperSize}
                      </div>
                      {p.lastError && (
                        <div className="mt-1 text-[11px] text-rose-300">{p.lastError}</div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTestConnection(p)}
                        className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                      >
                        <Wifi className="h-3 w-3" /> Uji
                      </button>
                      {canPrint && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTestPrint(p)}
                          className="inline-flex items-center gap-1 rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-[11px] text-[#34D399] hover:bg-[#10B981]/20"
                        >
                          <Printer className="h-3 w-3" /> Test Print
                        </button>
                      )}
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => loadPrinterForm(p)}
                            className="rounded border border-[#1E293B] bg-[#070B12] px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRequestConfirm({
                                title: `Hapus Printer "${p.name}"?`,
                                description: 'Profil printer ini akan dihapus dari toko aktif.',
                                confirmLabel: 'Hapus Printer',
                                onConfirm: async () => {
                                  const res = await controlApiClient.deleteBusinessPrinter(
                                    p.id,
                                    p.storeId
                                  );
                                  onSnapshotUpdated(res.snapshot);
                                  if (editingId === p.id) resetPrinterForm();
                                  onNotify(`Printer "${p.name}" dihapus.`);
                                },
                              })
                            }
                            className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Preview & Quick Order Print Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Eye className="h-4 w-4 text-[#06B6D4]" />
              Pratinjau &amp; Cetak Struk / Invoice Order
            </h4>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPreviewMode('THERMAL')}
                className={`rounded border px-2 py-1 text-[11px] ${
                  previewMode === 'THERMAL'
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                }`}
              >
                Thermal Struk
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('A4')}
                className={`rounded border px-2 py-1 text-[11px] ${
                  previewMode === 'A4'
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#131D2E] text-slate-300'
                }`}
              >
                Invoice A4
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={selectedOrderCode}
              onChange={(e) => setSelectedOrderCode(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-xs text-white"
            >
              {storeOrders.length === 0 ? (
                <option value="">Belum ada order</option>
              ) : (
                storeOrders.slice(0, 40).map((ord) => (
                  <option key={ord.id} value={ord.orderCode}>
                    {ord.orderCode} · {ord.customerName}
                  </option>
                ))
              )}
            </select>

            <select
              value={selectedPrinterId}
              onChange={(e) => setSelectedPrinterId(e.target.value)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-xs text-white"
            >
              <option value="">Printer Default Toko</option>
              {storePrinters.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.template.paperSize})
                </option>
              ))}
            </select>

            <select
              value={previewPaper}
              onChange={(e) => setPreviewPaper(e.target.value as PrinterPaperSize)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-2 text-xs text-white"
            >
              <option value="58MM">58mm (32 kol)</option>
              <option value="80MM">80mm (48 kol)</option>
              <option value="CUSTOM">Custom ({template.customColumns ?? 32} kol)</option>
              <option value="A4">Invoice A4</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={previewReprint}
                onChange={(e) => setPreviewReprint(e.target.checked)}
              />
              Tandai sebagai Cetak Ulang ([REPRINT])
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !selectedOrderCode}
                onClick={handleGeneratePreview}
                className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5 text-[#06B6D4]" /> Render Preview
              </button>
              <button
                type="button"
                disabled={busy || !selectedOrderCode || !canPrint}
                onClick={handlePrintSelectedOrder}
                className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070B12] hover:bg-[#34D399] disabled:opacity-40"
              >
                <Printer className="h-3.5 w-3.5" /> Cetak ke Printer
              </button>
            </div>
          </div>

          {previewData ? (
            <div className="space-y-2">
              {previewMode === 'THERMAL' ? (
                <pre className="max-h-72 overflow-auto rounded-lg border border-[#1E293B] bg-[#070B12] p-3 font-mono text-xs leading-relaxed text-emerald-200">
                  {previewData.receiptText}
                </pre>
              ) : (
                <iframe
                  title="Invoice A4 Preview"
                  srcDoc={previewData.a4Html}
                  className="h-72 w-full rounded-lg border border-[#1E293B] bg-white"
                />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `invoice-${previewData.orderCode}.html`,
                      previewData.a4Html,
                      'text/html;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#131D2E] px-2.5 py-1 text-[11px] text-slate-200"
                >
                  <FileText className="h-3 w-3 text-[#06B6D4]" /> Unduh HTML A4
                </button>
                <button
                  type="button"
                  onClick={() => void printHtmlViaHiddenIframe(previewData.a4Html)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-[11px] text-[#34D399]"
                >
                  <Printer className="h-3 w-3" /> Cetak PDF / A4 Sistem
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
              Klik &ldquo;Render Preview&rdquo; untuk melihat hasil struk 58mm/80mm atau Invoice A4 sebelum mencetak.
            </div>
          )}
        </div>

        {/* Right: Print Queue History */}
        <div className="space-y-3 rounded-xl border border-[#1E293B] bg-[#0E1523] p-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              Antrean &amp; Riwayat Cetak ({storeJobs.length})
            </h4>
            <button
              type="button"
              onClick={async () => {
                const snap = await controlApiClient.getBusinessSnapshot(activeStore?.id);
                onSnapshotUpdated(snap);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Muat Ulang
            </button>
          </div>

          {storeJobs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#1E293B] p-6 text-center text-xs text-slate-400">
              Belum ada riwayat antrean cetak untuk toko ini.
            </div>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {storeJobs.slice(0, 40).map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E293B] bg-[#131D2E] p-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                      <span>{job.printerName}</span>
                      <span className="text-slate-400">· {job.kind}</span>
                      {job.orderCode && <span className="text-cyan-300">· {job.orderCode}</span>}
                      {job.isReprint && (
                        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          REPRINT
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] ${
                          job.status === 'PRINTED' || job.status === 'SENT_TO_DEVICE'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : job.status === 'FAILED'
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {job.paperSize} · Percobaan ke-{job.attemptCount} · {job.actor} ·{' '}
                      {formatDateTimeId(job.updatedAtMs)}
                    </div>
                    {job.lastError && (
                      <div className="mt-0.5 text-[11px] text-rose-300">{job.lastError}</div>
                    )}
                  </div>

                  {canPrint && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRetryJob(job)}
                      className="inline-flex items-center gap-1 rounded border border-[#1E293B] bg-[#070B12] px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400 disabled:opacity-40"
                    >
                      <RotateCcw className="h-3 w-3" /> Cetak Ulang
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
