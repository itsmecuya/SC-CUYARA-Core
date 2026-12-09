export interface NativePrinterCapabilities {
  isAndroidNative: boolean;
  bluetoothSupported: boolean;
  bluetoothEnabled: boolean;
  hasBluetoothConnectPermission: boolean;
  tcpSupported: boolean;
}

export interface PairedBluetoothPrinterDevice {
  name: string;
  address: string;
  bondState: number;
  majorDeviceClass: number;
}

export interface NativePrintResult {
  ok: boolean;
  address?: string;
  host?: string;
  port?: number;
  bytesSent?: number;
  latencyMs?: number;
}

interface AndroidNativeRpcGlobal {
  invokeAsync: (requestId: string, method: String, paramsJson: string) => void;
}

type RpcResolverFn = (requestId: string, ok: boolean, payload: unknown) => void;

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

declare global {
  interface Window {
    __CuyaraCoreNativeRpc?: AndroidNativeRpcGlobal;
    __cuyaraResolveRpc?: RpcResolverFn;
    __cuyaraDispatchEvent?: (eventType: string, payload: unknown) => void;
  }
}

const pendingPrinterRpcs = new Map<string, PendingRpc>();
let rpcHookInstalled = false;

function ensureNativeRpcHook(): void {
  if (typeof window === 'undefined' || rpcHookInstalled) return;
  rpcHookInstalled = true;

  const previousResolver =
    typeof window.__cuyaraResolveRpc === 'function' ? window.__cuyaraResolveRpc : null;

  window.__cuyaraResolveRpc = (requestId: string, ok: boolean, payload: unknown) => {
    const pending = pendingPrinterRpcs.get(requestId);
    if (pending) {
      pendingPrinterRpcs.delete(requestId);
      clearTimeout(pending.timer);
      if (ok) {
        pending.resolve(payload);
      } else {
        const msg =
          typeof payload === 'string'
            ? payload
            : payload && typeof payload === 'object' && 'message' in payload
              ? String((payload as { message: unknown }).message)
              : 'Native printer RPC gagal dijalankan.';
        pending.reject(new Error(msg));
      }
      return;
    }
    if (previousResolver) {
      previousResolver(requestId, ok, payload);
    }
  };
}

export function isAndroidNativePrinterAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.__CuyaraCoreNativeRpc) &&
    typeof window.__CuyaraCoreNativeRpc?.invokeAsync === 'function'
  );
}

async function invokeNativePrinterRpc<T>(
  method: string,
  params: Record<string, unknown> = {},
  timeoutMs = 15_000
): Promise<T> {
  if (!isAndroidNativePrinterAvailable() || !window.__CuyaraCoreNativeRpc) {
    throw new Error(
      'NATIVE_BRIDGE_UNAVAILABLE: Printer Bluetooth Classic hanya dapat dipindai & dicetak langsung dari aplikasi Android CUYARA Core. Di browser PC/LAN, gunakan printer TCP/LAN atau Cetak PDF/A4.'
    );
  }
  ensureNativeRpcHook();

  const requestId = `prt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingPrinterRpcs.delete(requestId);
      reject(new Error(`Timeout (${timeoutMs} ms) saat menjalankan RPC printer: ${method}`));
    }, timeoutMs);

    pendingPrinterRpcs.set(requestId, {
      resolve: resolve as (v: unknown) => void,
      reject,
      timer,
    });

    try {
      window.__CuyaraCoreNativeRpc!.invokeAsync(requestId, method, JSON.stringify(params));
    } catch (err) {
      clearTimeout(timer);
      pendingPrinterRpcs.delete(requestId);
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export const nativePrinterBridge = {
  isAvailable(): boolean {
    return isAndroidNativePrinterAvailable();
  },

  async getCapabilities(): Promise<NativePrinterCapabilities> {
    if (!isAndroidNativePrinterAvailable()) {
      return {
        isAndroidNative: false,
        bluetoothSupported: false,
        bluetoothEnabled: false,
        hasBluetoothConnectPermission: false,
        tcpSupported: false,
      };
    }
    return invokeNativePrinterRpc<NativePrinterCapabilities>('getPrinterCapabilities');
  },

  async requestBluetoothPermission(): Promise<{ alreadyGranted: boolean; requested: boolean }> {
    return invokeNativePrinterRpc('requestBluetoothPermission');
  },

  async listPairedBluetoothPrinters(): Promise<PairedBluetoothPrinterDevice[]> {
    return invokeNativePrinterRpc<PairedBluetoothPrinterDevice[]>('listPairedBluetoothPrinters');
  },

  async testBluetoothPrinter(
    address: string
  ): Promise<{ ok: boolean; address: string; name: string; latencyMs: number }> {
    return invokeNativePrinterRpc('testBluetoothPrinter', { address }, 15_000);
  },

  async printBluetoothEscPos(address: string, base64Payload: string): Promise<NativePrintResult> {
    return invokeNativePrinterRpc<NativePrintResult>(
      'printBluetoothEscPos',
      { address, base64Payload },
      25_000
    );
  },

  async printTcpEscPos(
    host: string,
    port: number,
    base64Payload: string,
    timeoutMs = 5_000
  ): Promise<NativePrintResult> {
    return invokeNativePrinterRpc<NativePrintResult>(
      'printTcpEscPos',
      { host, port, base64Payload, timeoutMs },
      timeoutMs + 3_000
    );
  },
};

/**
 * Mencetak HTML invoice A4 atau dokumen struk via hidden iframe tanpa window.open().
 * Aman untuk WebView/iframe AI Studio.
 */
export function printHtmlViaHiddenIframe(htmlDocument: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Document DOM tidak tersedia untuk mencetak.'));
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.className = 'pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 opacity-0';
    iframe.srcdoc = htmlDocument;

    const cleanup = () => {
      setTimeout(() => {
        iframe.remove();
      }, 1_500);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          reject(new Error('Konteks jendela cetak iframe tidak tersedia.'));
          return;
        }
        win.focus();
        win.print();
        cleanup();
        resolve();
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Gagal membuka dialog cetak sistem.'));
      }
    };

    document.body.appendChild(iframe);
  });
}
