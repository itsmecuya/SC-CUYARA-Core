import React, { useState } from 'react';
import { isValidPinFormat } from '../core/persistence';
import type { RestoreMergeMode, SessionBackupPayload } from '../core/sessionBackup';
import type {
  AccessControlRule,
  AiGovernanceConfig,
  NetworkStatusMode,
  ScheduledTask,
  SecurityLockConfig,
  V2PluginDeclaration,
  WatchdogConfig,
  WhatsAppAccount,
} from '../core/types';
import { EncryptedBackupPanel } from './EncryptedBackupPanel';
import { WatchdogPanel } from './WatchdogPanel';
import { Lock, Cpu, ShieldCheck, RotateCcw, KeyRound, Fingerprint } from 'lucide-react';

interface SettingsViewProps {
  accounts: WhatsAppAccount[];
  accessRules: AccessControlRule[];
  tasks: ScheduledTask[];
  plugins: V2PluginDeclaration[];
  aiGovernance: AiGovernanceConfig;
  securityLock: SecurityLockConfig;
  watchdogConfig: WatchdogConfig;
  networkStatus: NetworkStatusMode;
  lastRecoverySummary: string | null;
  onUpdateGovernance: (next: AiGovernanceConfig) => void;
  onUpdateSecurityLock: (next: SecurityLockConfig) => void;
  onUpdateWatchdogConfig: (next: WatchdogConfig) => void;
  onSimulateNetwork: (next: NetworkStatusMode) => void;
  onRunWatchdogNow: () => void;
  onRestoreBackup: (payload: SessionBackupPayload, mode: RestoreMergeMode) => void;
  onBackupExportedLog: (accountCount: number) => void;
  onResetWorkspace: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  accounts,
  accessRules,
  tasks,
  plugins,
  aiGovernance,
  securityLock,
  watchdogConfig,
  networkStatus,
  lastRecoverySummary,
  onUpdateGovernance,
  onUpdateSecurityLock,
  onUpdateWatchdogConfig,
  onSimulateNetwork,
  onRunWatchdogNow,
  onRestoreBackup,
  onBackupExportedLog,
  onResetWorkspace,
}) => {
  const [pinDraft, setPinDraft] = useState(securityLock.pinCode);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSaved, setPinSaved] = useState<string | null>(null);

  const allApproved =
    aiGovernance.ownerApprovedProvider &&
    aiGovernance.ownerApprovedDataScope &&
    aiGovernance.ownerApprovedSpendLimit;

  const handleSavePinLock = (enableLock: boolean) => {
    setPinSaved(null);
    if (!enableLock) {
      setPinError(null);
      onUpdateSecurityLock({
        ...securityLock,
        pinLockEnabled: false,
      });
      setPinSaved('Security PIN lock disabled.');
      return;
    }

    const cleanPin = pinDraft.trim();
    if (!isValidPinFormat(cleanPin)) {
      setPinError('Enter a numeric PIN (4 to 6 digits) before enabling Security Lock.');
      return;
    }

    setPinError(null);
    onUpdateSecurityLock({
      ...securityLock,
      pinLockEnabled: true,
      pinCode: cleanPin,
    });
    setPinSaved('Security PIN lock enabled for Delete Session, Logout, and OWNER rule removal.');
  };

  return (
    <div className="space-y-6">
      {/* Security Lock (PIN & Android Biometric Policy) */}
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                Security Lock (PIN &amp; Biometric Policy)
              </h2>
              <p className="text-xs text-[#AAA1AC]">
                Protects Delete Session, Logout, and OWNER access rule removal from accidental changes.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              securityLock.pinLockEnabled ? 'text-[#35C98A]' : 'text-[#AAA1AC]'
            }`}
          >
            {securityLock.pinLockEnabled ? 'PIN Lock Active' : 'Unlocked'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label htmlFor="security-pin-input" className="block text-xs font-medium text-[#AAA1AC]">
              Operator Security PIN (4–6 digits)
            </label>
            <input
              id="security-pin-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 2580"
              className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-sm text-[#F6F2F6] tracking-widest focus:border-[#E92E9A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 md:col-span-7">
            <button
              type="button"
              onClick={() => handleSavePinLock(true)}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{securityLock.pinLockEnabled ? 'Update PIN' : 'Enable PIN Lock'}</span>
            </button>
            {securityLock.pinLockEnabled && (
              <button
                type="button"
                onClick={() => handleSavePinLock(false)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-2 text-xs font-medium text-[#F6F2F6] hover:border-[#F06476]/60"
              >
                <span>Disable PIN Lock</span>
              </button>
            )}
          </div>
        </div>

        <label className="mt-4 flex items-center gap-2.5 text-xs text-[#F6F2F6] cursor-pointer">
          <input
            type="checkbox"
            checked={securityLock.biometricPreferred}
            onChange={(e) =>
              onUpdateSecurityLock({
                ...securityLock,
                biometricPreferred: e.target.checked,
              })
            }
            className="h-4 w-4 accent-[#E92E9A]"
          />
          <Fingerprint className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
          <span>Prefer Android BiometricPrompt hardware authentication on Android devices</span>
        </label>

        {pinError && (
          <p role="alert" className="mt-2.5 text-xs font-medium text-[#F06476]">
            {pinError}
          </p>
        )}
        {pinSaved && (
          <p className="mt-2.5 text-xs font-medium text-[#35C98A]">{pinSaved}</p>
        )}
      </section>

      <WatchdogPanel
        config={watchdogConfig}
        networkStatus={networkStatus}
        lastRecoverySummary={lastRecoverySummary}
        onUpdateConfig={onUpdateWatchdogConfig}
        onSimulateNetwork={onSimulateNetwork}
        onRunWatchdogNow={onRunWatchdogNow}
      />

      <EncryptedBackupPanel
        accounts={accounts}
        accessRules={accessRules}
        tasks={tasks}
        plugins={plugins}
        onRestoreBackup={onRestoreBackup}
        onBackupExportedLog={onBackupExportedLog}
      />

      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#302833] pb-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[#F0B44D]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                AI Integration Governance
              </h2>
              <p className="text-xs text-[#AAA1AC]">
                Disabled by policy until owner approves provider/model, data scope, and spending limits.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#F0B44D]">
            {aiGovernance.enabled ? 'Enabled' : 'Disabled by Policy'}
          </span>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <label className="flex items-center gap-3 cursor-pointer text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={aiGovernance.ownerApprovedProvider}
              onChange={(e) =>
                onUpdateGovernance({
                  ...aiGovernance,
                  ownerApprovedProvider: e.target.checked,
                  enabled: false,
                })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Owner approved provider and model specification</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={aiGovernance.ownerApprovedDataScope}
              onChange={(e) =>
                onUpdateGovernance({
                  ...aiGovernance,
                  ownerApprovedDataScope: e.target.checked,
                  enabled: false,
                })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Owner approved message data-sharing scope</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer text-[#F6F2F6]">
            <input
              type="checkbox"
              checked={aiGovernance.ownerApprovedSpendLimit}
              onChange={(e) =>
                onUpdateGovernance({
                  ...aiGovernance,
                  ownerApprovedSpendLimit: e.target.checked,
                  enabled: false,
                })
              }
              className="h-4 w-4 accent-[#E92E9A]"
            />
            <span>Owner approved hard spending limits</span>
          </label>
        </div>

        <p className="mt-4 text-xs text-[#AAA1AC]">
          {allApproved
            ? 'All governance prerequisites checked. AI runtime wiring remains decoupled until explicitly provisioned in native build config (never entered in chat).'
            : 'All three owner governance approvals are required before AI features can be activated. API keys are never collected here.'}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 space-y-2.5">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
              Native ARM64 &amp; Javet Compatibility
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#AAA1AC]">
            Target ABI is locked to <span className="font-mono text-[#F6F2F6]">arm64-v8a</span>.
            Before declaring the embedded Node.js engine operational, verify Javet Maven artifact resolution (
            <span className="font-mono text-[#F6F2F6]">javet-node-android</span>), WebSocket/TLS support, and Baileys crypto execution on physical ARM64 hardware.
          </p>
        </section>

        <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#35C98A]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
              Credential &amp; Backup Isolation
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#AAA1AC]">
            Android <span className="font-mono text-[#F6F2F6]">allowBackup</span> (auto-backup cloud tanpa enkripsi passphrase) tetap dinonaktifkan dan{' '}
            <span className="font-mono text-[#F6F2F6]">data_extraction_rules.xml</span> mengecualikan{' '}
            <span className="font-mono text-[#F6F2F6]">files/accounts/</span> serta{' '}
            <span className="font-mono text-[#F6F2F6]">sharedpref</span>. Untuk pindah HP atau antisipasi aplikasi terhapus, gunakan fitur{' '}
            <span className="font-medium text-[#F6F2F6]">Backup &amp; Pemulihan Sesi Terenkripsi</span> di atas.
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-semibold text-[#F6F2F6]">
              Local Console &amp; Settings Persistence
            </h3>
            <p className="text-xs text-[#AAA1AC]">
              Preferensi Settings, daftar akun, aturan akses, dan jadwal disimpan di penyimpanan lokal browser agar tetap bertahan setelah reload.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#302833] bg-[#09090B] px-3.5 py-2 text-xs font-medium text-[#AAA1AC] transition-all duration-150 hover:border-[#F06476]/60 hover:text-[#F06476] active:scale-[0.97] shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Workspace Defaults</span>
          </button>
        </div>
      </section>
    </div>
  );
};
