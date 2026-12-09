import type {
  BusinessOrderWorkflowStatus,
  BusinessPaymentStatus,
  BusinessRole,
} from '../../core/businessTypes';

export interface BusinessConfirmRequest {
  title: string;
  description: string;
  confirmLabel?: string;
  confirmTone?: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

export function formatRp(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Rp 0';
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}

export function formatDateTimeId(ms: number | null | undefined): string {
  if (!ms) return '-';
  try {
    return new Date(ms).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function readFileAsBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ORDER_STATUS_STYLE: Record<BusinessOrderWorkflowStatus, string> = {
  PENDING: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  CONFIRMED: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  PROCESSING: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  READY: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  SHIPPED: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
  COMPLETED: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  CANCELLED: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  REFUNDED: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
};

export const PAYMENT_STATUS_STYLE: Record<BusinessPaymentStatus, string> = {
  UNPAID: 'border-slate-600 bg-slate-800/60 text-slate-300',
  PENDING: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  PARTIAL: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  PAID: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  FAILED: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  EXPIRED: 'border-slate-600 bg-slate-800/70 text-slate-400',
  REFUNDED: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
};

export const ALLOWED_NEXT_ORDER_STATUS: Record<
  BusinessOrderWorkflowStatus,
  BusinessOrderWorkflowStatus[]
> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  PROCESSING: ['READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
  READY: ['SHIPPED', 'COMPLETED', 'CANCELLED'],
  SHIPPED: ['COMPLETED', 'CANCELLED', 'REFUNDED'],
  COMPLETED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

export const ALL_BUSINESS_ROLES: BusinessRole[] = [
  'OWNER',
  'ADMIN',
  'MANAGER',
  'CASHIER',
  'INVENTORY',
  'MARKETING',
  'AUDITOR',
];
