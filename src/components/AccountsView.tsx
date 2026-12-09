import React, { useEffect, useState } from 'react';
import { validateWhatsAppPhoneInput } from '../core/botBridge';
import {
  calculateReconnectBackoffMs,
  isAccountConfirmedOnline,
} from '../core/runtimeManager';
import type { AccountConfig, PairingMethod, WhatsAppAccount } from '../core/types';
import { AccountStateText, DeterministicQrSvg } from './StatusPrimitives';
import {
  Play,
  Square,
  RotateCw,
  QrCode,
  KeyRound,
  LogOut,
  Trash2,
  Plus,
  AlertTriangle,
  Copy,
  Check,
  Activity,
  FileKey2,
} from 'lucide-react';

interface AccountsViewProps {
  accounts: WhatsAppAccount[];
  selectedQrAccountId: string | null;
  onSelectQrAccount: (accountId: string | null) => void;
  onAddAccount: (label: string, phoneHint: string) => void;
  onStartAccount: (accountId: string) => void;
  onStopAccount: (accountId: string) => void;
  onReconnectAccount: (accountId: string) => void;
  onLogoutAccount: (accountId: string) => void;
  onDeleteSession: (accountId: string) => void;
  onRequestQr: (accountId: string) => void;
  onRequestPairingCode: (accountId: string, phoneNumber: string) => void;
  onUpdateAccountConfig: (accountId: string, patch: Partial<AccountConfig>) => void;
  onRunHealthTick: () => void;
  onOpenBackupRestore?: () => void;
}

const PREFIX_PRESETS = ['.', '!', '/', '#'];

export const AccountsView: React.FC<AccountsViewProps> = ({
  accounts,
  selectedQrAccountId,
  onSelectQrAccount,
  onAddAccount,
  onStartAccount,
  onStopAccount,
  onReconnectAccount,
  onLogoutAccount,
  onDeleteSession,
  onRequestQr,
  onRequestPairingCode,
  onUpdateAccountConfig,
  onRunHealthTick,
  onOpenBackupRestore,
}) => {
  const [label, setLabel] = useState('');
  const [phoneHint, setPhoneHint] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WhatsAppAccount | null>(null);
  const [pairingMethod, setPairingMethod] = useState<PairingMethod>('QR');
  const [pairingPhoneInput, setPairingPhoneInput] = useState('');
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [isRequestingCode, setIsRequestingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeQrAccount =
    accounts.find((a) => a.id === selectedQrAccountId) ?? accounts[0] ?? null;

  useEffect(() => {
    setPairingPhoneInput(activeQrAccount?.phoneNumberHint ?? '');
    setPairingError(null);
    setIsRequestingCode(false);
    setCopiedCode(false);
  }, [activeQrAccount?.id, activeQrAccount?.phoneNumberHint]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setFormError('Account label is required to provision an isolated directory.');
      return;
    }
    setFormError(null);
    onAddAccount(label.trim(), phoneHint.trim());
    setLabel('');
    setPhoneHint('');
  };

  const pairingValidation = validateWhatsAppPhoneInput(pairingPhoneInput, 'en');

  const handleGeneratePairingCode = async () => {
    if (!activeQrAccount || isRequestingCode) return;
    if (!pairingValidation.valid) {
      setPairingError(pairingValidation.reason || 'Invalid phone number.');
      return;
    }
    setIsRequestingCode(true);
    try {
      setPairingError(null);
      await Promise.resolve(onRequestPairingCode(activeQrAccount.id, pairingValidation.digits));
    } catch (err) {
      setPairingError(err instanceof Error ? err.message : 'Invalid phone number.');
    } finally {
      setIsRequestingCode(false);
    }
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-5">
          <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
            Add Isolated Account
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Provisions dedicated auth, session, database, config, cache, and log directories.
          </p>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="new-account-label" className="block text-xs font-medium text-[#94A3B8]">
                Account Label
              </label>
              <input
                id="new-account-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Sales Automation"
                className="mt-1.5 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] placeholder-[#94A3B8]/50 focus:border-[#10B981] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-account-phone" className="block text-xs font-medium text-[#94A3B8]">
                Phone Number Hint (optional)
              </label>
              <input
                id="new-account-phone"
                type="text"
                value={phoneHint}
                onChange={(e) => setPhoneHint(e.target.value)}
                placeholder="e.g. +62 812-3456-7890"
                className="mt-1.5 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] placeholder-[#94A3B8]/50 focus:border-[#10B981] focus:outline-none"
              />
            </div>
            {formError && (
              <p role="alert" className="text-xs font-medium text-[#FB7185]">
                {formError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#052E16] transition-colors hover:bg-[#34D399] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Account</span>
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 xl:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                Pairing Inspector (QR &amp; Phone Code)
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {activeQrAccount
                  ? `Target: ${activeQrAccount.label} (${activeQrAccount.id})`
                  : 'Select an account to inspect pairing state'}
              </p>
            </div>
            {accounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="qr-account-select" className="sr-only">
                  Select Pairing Account
                </label>
                <select
                  id="qr-account-select"
                  value={activeQrAccount?.id ?? ''}
                  onChange={(e) => onSelectQrAccount(e.target.value)}
                  className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.label}
                    </option>
                  ))}
                </select>
                {activeQrAccount && pairingMethod === 'QR' && (
                  <button
                    type="button"
                    onClick={() => onRequestQr(activeQrAccount.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60 whitespace-nowrap"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Refresh QR</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Pairing Method"
            className="mt-4 inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pairingMethod === 'QR'}
              onClick={() => setPairingMethod('QR')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                pairingMethod === 'QR'
                  ? 'bg-[#10B981] text-[#052E16]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pairingMethod === 'PAIRING_CODE'}
              onClick={() => setPairingMethod('PAIRING_CODE')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                pairingMethod === 'PAIRING_CODE'
                  ? 'bg-[#10B981] text-[#052E16]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pairing Code</span>
            </button>
          </div>

          {activeQrAccount ? (
            pairingMethod === 'QR' ? (
              <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                {activeQrAccount.qrPayload ? (
                  <DeterministicQrSvg
                    payload={activeQrAccount.qrPayload}
                    label={activeQrAccount.label}
                  />
                ) : (
                  <div className="flex h-[200px] w-[200px] shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#070B12] p-4 text-center">
                    <QrCode className="h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
                    <p className="mt-2 text-xs text-[#94A3B8]">
                      No active QR payload. Click Start or Refresh QR.
                    </p>
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[#FBBF24]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium">
                      {activeQrAccount.isPendingV2Source
                        ? 'Test-Double Pairing Preview (Not Live WhatsApp)'
                        : 'Baileys QR Link Ready'}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[#94A3B8]">
                    On Android ARM64 with the verbatim V2 source installed, this panel renders the live
                    Baileys QR string directly via ZXing Bitmap without a WebView.
                  </p>
                  <div className="space-y-1 font-mono text-[11px] text-[#94A3B8]">
                    <p className="truncate">Auth: .../accounts/{activeQrAccount.id}/auth</p>
                    <p className="truncate">Session: .../accounts/{activeQrAccount.id}/session</p>
                    <p className="truncate">DB: .../accounts/{activeQrAccount.id}/db</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="flex items-center gap-2 text-xs text-[#FBBF24]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-medium">
                    {activeQrAccount.isPendingV2Source
                      ? '[TEST DOUBLE] Pairing Code Preview (Pending Verbatim V2 Baileys Link)'
                      : 'Baileys 8-Character Pairing Code'}
                  </span>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="pairing-phone-input"
                      className="block text-xs font-medium text-[#94A3B8]"
                    >
                      WhatsApp Phone Number (with country code)
                    </label>
                    <input
                      id="pairing-phone-input"
                      type="tel"
                      disabled={isRequestingCode}
                      value={pairingPhoneInput}
                      onChange={(e) => {
                        setPairingPhoneInput(e.target.value);
                        if (pairingError) setPairingError(null);
                      }}
                      placeholder="6281234567890"
                      className="mt-1.5 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none disabled:opacity-60"
                    />
                    {pairingValidation.digits && (
                      <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                        Normalized: {pairingValidation.digits}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isRequestingCode}
                    onClick={() => void handleGeneratePairingCode()}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E16] hover:bg-[#34D399] disabled:opacity-45 whitespace-nowrap"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isRequestingCode ? 'Requesting…' : 'Generate Pairing Code'}</span>
                  </button>
                </div>

                {pairingError && (
                  <p role="alert" className="text-xs font-medium text-[#FB7185]">
                    {pairingError}
                  </p>
                )}

                {activeQrAccount.pairingCode ? (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#10B981]/40 bg-[#070B12] px-5 py-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                        8-Character Link Code
                      </p>
                      <p
                        data-testid="pairing-code-value"
                        className="mt-1 font-mono text-2xl font-bold tracking-[0.2em] text-[#F1F5F9]"
                      >
                        {activeQrAccount.pairingCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeQrAccount.pairingCode ?? '')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#94A3B8]">
                    Enter a WhatsApp number and generate an 8-character pairing code as a QR-free alternative.
                  </p>
                )}
              </div>
            )
          ) : (
            <p className="mt-6 text-sm text-[#94A3B8]">No accounts available.</p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6">
        <div className="flex flex-col gap-3 border-b border-[#1E293B] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Isolated WhatsApp Accounts ({accounts.length})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Operations affect only the selected account. Delete Session preserves all other accounts and app configuration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenBackupRestore && (
              <button
                type="button"
                onClick={onOpenBackupRestore}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#10B981]/50 bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:bg-[#10B981]/15 whitespace-nowrap shrink-0"
              >
                <FileKey2 className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                <span>Backup / Pulihkan Sesi</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRunHealthTick}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60 whitespace-nowrap shrink-0"
            >
              <Activity className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              <span>Run Health Check</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#1E293B]">
          {accounts.map((account) => {
            const online = isAccountConfirmedOnline(account);
            const nextBackoffSec = Math.round(
              calculateReconnectBackoffMs(account.reconnectAttempts) / 1000
            );
            return (
              <div key={account.id} className="space-y-4 py-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-base font-semibold text-[#F1F5F9]">
                        {account.label}
                      </h3>
                      <span className="font-mono text-xs text-[#94A3B8]">{account.id}</span>
                      {account.phoneNumberHint && (
                        <span className="text-xs text-[#94A3B8] tabular-nums">
                          · {account.phoneNumberHint}
                        </span>
                      )}
                      <AccountStateText state={account.state} isConfirmedOnline={online} />
                    </div>
                    <p className="truncate font-mono text-xs text-[#94A3B8]">
                      Storage Root: {account.storagePaths.rootDir} · Boots: {account.bootCount} ·
                      Attempts: {account.reconnectAttempts}/{account.config.maxReconnectAttempts} (backoff{' '}
                      {nextBackoffSec}s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartAccount(account.id)}
                      aria-label={`Start ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                      <span>Start</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStopAccount(account.id)}
                      aria-label={`Stop ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#94A3B8]/60 whitespace-nowrap"
                    >
                      <Square className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      <span>Stop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onReconnectAccount(account.id)}
                      aria-label={`Reconnect ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#06B6D4]/60 whitespace-nowrap"
                    >
                      <RotateCw className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>Reconnect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectQrAccount(account.id);
                        onRequestQr(account.id);
                      }}
                      aria-label={`QR Pairing for ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#10B981]/60 whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                      <span>QR Pairing</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLogoutAccount(account.id)}
                      aria-label={`Logout ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#F59E0B]/60 whitespace-nowrap"
                    >
                      <LogOut className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(account)}
                      aria-label={`Delete Session for ${account.label}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F43F5E]/40 bg-[#131D2E] px-3 py-1.5 text-xs font-medium text-[#FB7185] hover:bg-[#F43F5E]/10 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete Session</span>
                    </button>
                  </div>
                </div>

                {/* Per-Account Quick Bot Mode, Prefix & Auto-Reconnect Bar */}
                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[#1E293B]/80 bg-[#070B12]/70 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#94A3B8]">Bot Mode:</span>
                    <button
                      type="button"
                      aria-label={`Bot mode for ${account.label}`}
                      onClick={() =>
                        onUpdateAccountConfig(account.id, {
                          selfMode: !account.config.selfMode,
                        })
                      }
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        account.config.selfMode
                          ? 'border-[#06B6D4]/60 bg-[#06B6D4]/15 text-[#22D3EE]'
                          : 'border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]'
                      }`}
                    >
                      {account.config.selfMode ? 'Self-Only' : 'Public'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`prefix-${account.id}`} className="text-[#94A3B8]">
                      Prefix:
                    </label>
                    <div className="flex items-center gap-1">
                      {PREFIX_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateAccountConfig(account.id, { prefix: preset })}
                          aria-label={`Set prefix ${preset} for ${account.label}`}
                          className={`h-7 w-7 rounded border font-mono text-xs ${
                            account.config.prefix === preset
                              ? 'border-[#10B981] bg-[#10B981]/20 text-[#34D399]'
                              : 'border-[#1E293B] bg-[#0E1523] text-[#94A3B8] hover:text-[#F1F5F9]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      <input
                        id={`prefix-${account.id}`}
                        type="text"
                        maxLength={3}
                        value={account.config.prefix}
                        onChange={(e) =>
                          onUpdateAccountConfig(account.id, { prefix: e.target.value || '.' })
                        }
                        className="ml-1 h-7 w-12 rounded border border-[#1E293B] bg-[#0E1523] px-2 text-center font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="ml-auto flex items-center gap-2 cursor-pointer text-[#94A3B8]">
                    <input
                      type="checkbox"
                      checked={account.config.autoReconnect}
                      onChange={(e) =>
                        onUpdateAccountConfig(account.id, { autoReconnect: e.target.checked })
                      }
                      className="h-3.5 w-3.5 accent-[#10B981]"
                    />
                    <span>Smart Auto-Reconnect</span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-session-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 shadow-2xl">
            <h2
              id="delete-session-dialog-title"
              className="font-display text-lg font-semibold text-[#F1F5F9]"
            >
              Delete Session for {deleteTarget.label}?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
              This will stop only <strong className="text-[#F1F5F9]">{deleteTarget.label}</strong>&apos;s
              runtime socket and delete only its authentication and session directory (
              <span className="font-mono text-xs">{deleteTarget.storagePaths.authDir}</span>).
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#FBBF24]">
              QR pairing will be required again for this account. All other accounts and app data remain untouched.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#1E293B] bg-[#131D2E] px-4 py-2 text-xs font-medium text-[#F1F5F9] hover:border-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSession(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="min-h-[40px] rounded-lg bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-[#FB7185] hover:text-[#070B12]"
              >
                Confirm Delete Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
