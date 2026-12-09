import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Printer,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import type { BotLanguage, MultiBotSnapshot } from '../core/autoReadStoryTypes';
import type {
  BusinessCenterSnapshot,
  BusinessRole,
  FinancialReportSnapshot,
} from '../core/businessTypes';
import { hasBusinessPermission } from '../core/businessTypes';
import {
  controlApiClient,
  getActiveBusinessRole,
  setActiveBusinessRole,
} from '../core/controlApiClient';
import {
  loadOfflinePosQueue,
  runOfflinePosQueueSync,
  type OfflinePosQueuedRecord,
} from '../core/posOfflineQueue';
import { BusinessCatalogInventoryTab } from './business/BusinessCatalogInventoryTab';
import { BusinessCrmMarketingTab } from './business/BusinessCrmMarketingTab';
import { BusinessDashboardTab } from './business/BusinessDashboardTab';
import { BusinessFinanceAiTab } from './business/BusinessFinanceAiTab';
import {
  ALL_BUSINESS_ROLES,
  type BusinessConfirmRequest,
} from './business/BusinessFormatters';
import { BusinessOrdersTransactionsTab } from './business/BusinessOrdersTransactionsTab';
import { BusinessPosTab } from './business/BusinessPosTab';
import { BusinessPrinterTab } from './business/BusinessPrinterTab';
import { BusinessSettingsTab } from './business/BusinessSettingsTab';
import { ConfirmActionModal } from './ConfirmActionModal';

interface BusinessStoreViewProps {
  language: BotLanguage;
  isMock: boolean;
  sensorNomor: boolean;
  botsSnapshot: MultiBotSnapshot | null;
}

type BusinessCenterTab =
  | 'dashboard'
  | 'pos'
  | 'catalog'
  | 'orders'
  | 'crm'
  | 'finance'
  | 'printer'
  | 'settings';

export const BusinessStoreView: React.FC<BusinessStoreViewProps> = ({
  isMock,
  sensorNomor,
  botsSnapshot,
}) => {
  const [activeTab, setActiveTab] = useState<BusinessCenterTab>('dashboard');
  const [activeRole, setActiveRole] = useState<BusinessRole>(() => getActiveBusinessRole());
  const [snapshot, setSnapshot] = useState<BusinessCenterSnapshot | null>(null);
  const [report, setReport] = useState<FinancialReportSnapshot | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM'>('MONTHLY');
  const [reportStoreScope, setReportStoreScope] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflinePosQueuedRecord[]>(() =>
    loadOfflinePosQueue()
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<BusinessConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadData = useCallback(
    async (
      preferredStoreId?: string,
      periodOverride = reportPeriod,
      scopeOverride = reportStoreScope
    ) => {
      if (isMock) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const snap = await controlApiClient.getBusinessSnapshot(preferredStoreId);
        setSnapshot(snap);
        if (hasBusinessPermission(getActiveBusinessRole(), 'finance:read')) {
          const rep = await controlApiClient.getFinancialReport({
            storeId: scopeOverride === 'ALL' ? 'ALL' : snap.activeStoreId,
            period: periodOverride,
          });
          setReport(rep);
        } else {
          setReport(null);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal memuat data CUYARA Business Center.'
        );
      } finally {
        setBusy(false);
      }
    },
    [isMock, reportPeriod, reportStoreScope]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Listen to browser online/offline transitions for automatic POS queue sync
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const pending = loadOfflinePosQueue().filter(
        (q) => q.syncStatus === 'PENDING' || q.syncStatus === 'FAILED'
      );
      if (pending.length > 0 && !isMock) {
        const res = await runOfflinePosQueueSync((batch) =>
          controlApiClient.syncOfflinePosBatch(batch)
        );
        setOfflineQueue(res.queue);
        if (res.syncedCount > 0 || res.conflictCount > 0) {
          setNoticeMsg(
            `Koneksi kembali — Auto-sync POS: ${res.syncedCount} synced, ${res.conflictCount} konflik.`
          );
          void loadData();
        }
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isMock, loadData]);

  const handleRoleChange = async (role: BusinessRole) => {
    setActiveBusinessRole(role);
    setActiveRole(role);
    setNoticeMsg(`Mode peran akses diubah ke ${role}.`);
    await loadData(snapshot?.activeStoreId);
  };

  const handleSnapshotUpdated = useCallback(
    (snap: BusinessCenterSnapshot) => {
      setSnapshot(snap);
      if (hasBusinessPermission(getActiveBusinessRole(), 'finance:read') && !isMock) {
        void controlApiClient
          .getFinancialReport({
            storeId: reportStoreScope === 'ALL' ? 'ALL' : snap.activeStoreId,
            period: reportPeriod,
          })
          .then(setReport)
          .catch(() => {});
      }
    },
    [isMock, reportPeriod, reportStoreScope]
  );

  if (isMock) {
    return (
      <div className="rounded-2xl border border-[#1E293B] bg-[#0E1523] p-6 text-slate-300">
        <h2 className="text-lg font-semibold text-white">
          CUYARA Business Center (Backend Diperlukan)
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Business Center menggunakan penyimpanan persisten server Node.js/Android agar POS, stok, transaksi multi-toko, laporan keuangan, dan sinkronisasi WhatsApp berjalan nyata tanpa data simulasi.
        </p>
      </div>
    );
  }

  const activeStore =
    snapshot?.stores.find((s) => s.id === snapshot.activeStoreId) ?? snapshot?.stores[0];
  const pendingOfflineCount = offlineQueue.filter((q) => q.syncStatus !== 'SYNCED').length;

  return (
    <div className="space-y-4">
      {/* Unified Header */}
      <div className="rounded-2xl border border-[#1E293B] bg-[#0E1523] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                CUYARA All-in-One Business Center
              </h2>
              <p className="text-xs text-slate-400">
                POS Kasir, Katalog &amp; HPP, Multi-Toko, WhatsApp Commerce, CRM, Reseller, Laba Rugi &amp; AI Assistant
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Store Switcher */}
            {snapshot && snapshot.stores.length > 0 && (
              <select
                value={snapshot.activeStoreId}
                onChange={async (e) => {
                  const snap = await controlApiClient.activateBusinessStore(e.target.value);
                  handleSnapshotUpdated(snap);
                  setNoticeMsg('Toko aktif diperbarui.');
                }}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-1.5 text-xs font-medium text-white"
              >
                {snapshot.stores
                  .filter((s) => s.status === 'ACTIVE')
                  .map((st) => (
                    <option key={st.id} value={st.id}>
                      Toko: {st.name} ({st.code})
                    </option>
                  ))}
              </select>
            )}

            {/* Active RBAC Role */}
            <select
              value={activeRole}
              onChange={(e) => void handleRoleChange(e.target.value as BusinessRole)}
              className="rounded-lg border border-[#1E293B] bg-[#070B12] px-2.5 py-1.5 text-xs font-semibold text-[#34D399]"
              title="Peran RBAC"
            >
              {ALL_BUSINESS_ROLES.map((r) => (
                <option key={r} value={r}>
                  Peran: {r}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadData(activeStore?.id)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131D2E] px-3 py-1.5 text-xs text-slate-200 hover:border-[#10B981]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#1E293B] pt-3">
          {(
            [
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              {
                id: 'pos',
                label: pendingOfflineCount > 0 ? `POS Kasir (${pendingOfflineCount} Offline)` : 'POS Kasir',
                icon: ShoppingCart,
              },
              { id: 'catalog', label: 'Produk & Stok', icon: Boxes },
              { id: 'orders', label: 'Order & Transaksi', icon: ClipboardList },
              { id: 'crm', label: 'CRM, Promo & Reseller', icon: Users },
              { id: 'finance', label: 'Keuangan & AI', icon: BarChart3 },
              { id: 'printer', label: 'Printer & Invoice', icon: Printer },
              { id: 'settings', label: 'Multi-Toko, WA & RBAC', icon: Settings },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E293B] bg-[#131D2E] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Global Alerts */}
      {errorMsg && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white"
          >
            Tutup
          </button>
        </div>
      )}

      {noticeMsg && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {noticeMsg}
          </span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="text-emerald-300 hover:text-white"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tab Body */}
      {snapshot ? (
        <>
          {activeTab === 'dashboard' && (
            <BusinessDashboardTab
              snapshot={snapshot}
              report={report}
              activeRole={activeRole}
              offlinePendingCount={pendingOfflineCount}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'pos' && (
            <BusinessPosTab
              snapshot={snapshot}
              activeRole={activeRole}
              isOnline={isOnline}
              offlineQueue={offlineQueue}
              onRefreshQueue={setOfflineQueue}
              onSnapshotUpdated={handleSnapshotUpdated}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'catalog' && (
            <BusinessCatalogInventoryTab
              snapshot={snapshot}
              activeRole={activeRole}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'orders' && (
            <BusinessOrdersTransactionsTab
              snapshot={snapshot}
              activeRole={activeRole}
              sensorNomor={sensorNomor}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'crm' && (
            <BusinessCrmMarketingTab
              snapshot={snapshot}
              activeRole={activeRole}
              sensorNomor={sensorNomor}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'finance' && (
            <BusinessFinanceAiTab
              snapshot={snapshot}
              activeRole={activeRole}
              report={report}
              reportPeriod={reportPeriod}
              reportStoreScope={reportStoreScope}
              onChangeReportFilter={(nextPeriod, nextScope) => {
                setReportPeriod(nextPeriod);
                setReportStoreScope(nextScope);
                void loadData(snapshot.activeStoreId, nextPeriod, nextScope);
              }}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'printer' && (
            <BusinessPrinterTab
              snapshot={snapshot}
              activeRole={activeRole}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
          {activeTab === 'settings' && (
            <BusinessSettingsTab
              snapshot={snapshot}
              activeRole={activeRole}
              botsSnapshot={botsSnapshot}
              onChangeRole={(r) => void handleRoleChange(r)}
              onSnapshotUpdated={handleSnapshotUpdated}
              onRequestConfirm={setPendingConfirm}
              onNotify={(m) => {
                setErrorMsg(null);
                setNoticeMsg(m);
              }}
              onError={(m) => {
                setNoticeMsg(null);
                setErrorMsg(m);
              }}
            />
          )}
        </>
      ) : (
        <div className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-8 text-center text-xs text-slate-400">
          Memuat CUYARA All-in-One Business Center...
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        confirmTone={pendingConfirm?.confirmTone ?? 'danger'}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setPendingConfirm(null);
        }}
        onConfirm={async () => {
          if (!pendingConfirm) return;
          setConfirmBusy(true);
          try {
            await pendingConfirm.onConfirm();
          } finally {
            setConfirmBusy(false);
            setPendingConfirm(null);
          }
        }}
      />
    </div>
  );
};
