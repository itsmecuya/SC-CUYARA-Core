import React, { useEffect, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotInstanceSummary,
  BotLanguage,
  MultiBotSnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatPhoneWithSensor } from '../core/botBridge';
import { BotConnectionStateBadge } from './StatusPrimitives';
import {
  Bot,
  CheckCircle2,
  Edit3,
  Globe,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';

interface MultiBotViewProps {
  language: BotLanguage;
  isMock: boolean;
  userRole?: 'ADMIN' | 'USER';
  activeBotId: string;
  botsSnapshot: MultiBotSnapshot | null;
  sensorNomor: boolean;
  onRefreshMultiBots: () => Promise<void>;
  onSelectActiveBot: (botId: string) => Promise<void>;
  onNavigatePairing: () => void;
}

export const MultiBotView: React.FC<MultiBotViewProps> = ({
  language,
  isMock,
  userRole = 'ADMIN',
  activeBotId,
  botsSnapshot,
  sensorNomor,
  onRefreshMultiBots,
  onSelectActiveBot,
  onNavigatePairing,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Add new bot form
  const [newLabel, setNewLabel] = useState('');
  const [inheritGlobal, setInheritGlobal] = useState(true);

  // Rename state
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [editingLabelValue, setEditingLabelValue] = useState('');

  // Confirm delete bot modal
  const [confirmRemoveBot, setConfirmRemoveBot] = useState<BotInstanceSummary | null>(null);
  const [confirmResetSessionBot, setConfirmResetSessionBot] = useState<BotInstanceSummary | null>(null);

  // Global config editor
  const [globalDraft, setGlobalDraft] = useState<AutoReadStoryConfig | null>(
    botsSnapshot?.globalConfig ?? null
  );
  const [applyGlobalToExisting, setApplyGlobalToExisting] = useState(false);

  useEffect(() => {
    if (botsSnapshot?.globalConfig) {
      setGlobalDraft(botsSnapshot.globalConfig);
    }
  }, [botsSnapshot?.globalConfig]);

  const handleAddBot = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    setBusyId('__add__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const created = await controlApiClient.createBotInstance({
        label,
        inheritGlobalConfig: inheritGlobal,
      });
      setNewLabel('');
      await onRefreshMultiBots();
      await onSelectActiveBot(created.bot.id);
      setNoticeMsg(
        language === 'id'
          ? `Bot "${created.bot.label}" (${created.bot.id}) dibuat dengan sesi & workspace terisolasi.`
          : `Bot "${created.bot.label}" (${created.bot.id}) created with isolated workspace & auth directory.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan nomor bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEnabled = async (bot: BotInstanceSummary) => {
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateBotInstance(bot.id, { enabled: !bot.enabled });
      await onRefreshMultiBots();
      setNoticeMsg(
        `${bot.label} ${!bot.enabled ? (language === 'id' ? 'diaktifkan (ON)' : 'enabled') : language === 'id' ? 'dinonaktifkan (OFF)' : 'disabled'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status ON/OFF bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAccessMode = async (bot: BotInstanceSummary) => {
    const nextMode = (bot.config.accessMode ?? 'SELF') === 'SELF' ? 'PUBLIC' : 'SELF';
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateBotInstanceConfig(bot.id, { accessMode: nextMode });
      await onRefreshMultiBots();
      setNoticeMsg(`Mode akses "${bot.label}" diubah ke ${nextMode}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah mode akses bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (botId: string) => {
    const clean = editingLabelValue.trim();
    if (!clean) return;
    setBusyId(botId);
    setErrorMsg(null);
    try {
      await controlApiClient.updateBotInstance(botId, { label: clean });
      setEditingLabelId(null);
      await onRefreshMultiBots();
      setNoticeMsg('Nama bot diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah nama bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBotLifecycle = async (
    bot: BotInstanceSummary,
    action: 'start' | 'stop' | 'reconnect'
  ) => {
    setBusyId(bot.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (action === 'start') {
        await controlApiClient.startBotInstance(bot.id);
      } else if (action === 'stop') {
        await controlApiClient.stopBotInstance(bot.id);
      } else {
        await controlApiClient.reconnectBotInstance(bot.id);
      }
      await onRefreshMultiBots();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Gagal menjalankan ${action} pada ${bot.label}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSessionConfirmed = async () => {
    if (!confirmResetSessionBot) return;
    const bot = confirmResetSessionBot;
    setBusyId(bot.id);
    setErrorMsg(null);
    try {
      await controlApiClient.deleteBotSessionInstance(bot.id);
      setConfirmResetSessionBot(null);
      await onRefreshMultiBots();
      setNoticeMsg(`Sesi/logout bot "${bot.label}" berhasil dihapus tanpa mengganggu bot lain.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus sesi bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveBotConfirmed = async () => {
    if (!confirmRemoveBot) return;
    const bot = confirmRemoveBot;
    setBusyId(bot.id);
    setErrorMsg(null);
    try {
      const snap = await controlApiClient.removeBotInstance(bot.id);
      setConfirmRemoveBot(null);
      await onRefreshMultiBots();
      if (snap.activeBotId) {
        await onSelectActiveBot(snap.activeBotId);
      }
      setNoticeMsg(`Bot "${bot.label}" (${bot.id}) dan sesinya dihapus permanen.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus bot.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveGlobalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalDraft) return;
    setBusyId('__global__');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await controlApiClient.updateGlobalBotConfig(globalDraft, applyGlobalToExisting);
      await onRefreshMultiBots();
      setNoticeMsg(
        applyGlobalToExisting
          ? 'Konfigurasi Global tersimpan & diterapkan ke semua bot yang ada.'
          : 'Konfigurasi Global tersimpan untuk bot baru berikutnya.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi global.');
    } finally {
      setBusyId(null);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <h2 className="font-display text-lg font-bold text-[#F6F2F6]">
          Multi-Bot WhatsApp Manager (Backend Node.js Diperlukan)
        </h2>
        <p className="mt-2 text-sm text-[#AAA1AC]">
          Pengelolaan banyak nomor bot dengan sesi Baileys 7.0.2 terisolasi, pairing terpisah, dan konfigurasi per bot berjalan pada backend Node.js. Nonaktifkan `?mock=1` dan jalankan server untuk mengelola multi-bot.
        </p>
      </section>
    );
  }

  const bots = botsSnapshot?.bots ?? [];
  const connectedCount = bots.filter((b) => b.info.connectionState === 'CONNECTED').length;

  return (
    <div className="space-y-6">
      {/* Header & Add Bot */}
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#302833] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#E92E9A]" />
              <h2 className="font-display text-xl font-extrabold text-[#F6F2F6]">
                {language === 'id' ? 'Multi-Bot WhatsApp Manager' : 'Multi-Bot WhatsApp Manager'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              {language === 'id'
                ? 'Setiap nomor memiliki folder auth, socket Baileys, config fitur, listener, dan status runtime terisolasi.'
                : 'Each number runs in an isolated workspace with separate Baileys socket, auth folder, config, and logs.'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 font-mono text-[#F6F2F6] tabular-nums">
              Bot Aktif: <strong className="text-[#35C98A]">{connectedCount}</strong> / {bots.length}
            </span>
            <button
              type="button"
              onClick={() => void onRefreshMultiBots()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 font-semibold text-[#F6F2F6] hover:border-[#E92E9A]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#E92E9A]" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleAddBot(e)} className="grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#AAA1AC] mb-1">
              {language === 'id' ? 'Nama / Label Nomor Bot Baru' : 'New Bot Label'}
            </label>
            <input
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Contoh: Bot CS Toko / Bot Admin 2"
              className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="flex items-center gap-2 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6]">
              <input
                type="checkbox"
                checked={inheritGlobal}
                onChange={(e) => setInheritGlobal(e.target.checked)}
                className="accent-[#E92E9A]"
              />
              <span>Warisi Global Default Config</span>
            </label>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={busyId === '__add__'}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Nomor Bot</span>
            </button>
          </div>
        </form>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F06476]/45 bg-[#F06476]/10 text-[#F06476]'
                : 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {/* Bots Grid */}
      <section className="grid gap-4 lg:grid-cols-2">
        {bots.map((bot) => {
          const isSelected = bot.id === activeBotId;
          const isBusy = busyId === bot.id;
          const phoneLabel = bot.info.connectedPhone
            ? formatPhoneWithSensor(bot.info.connectedPhone, sensorNomor)
            : language === 'id'
            ? 'Belum terpairing'
            : 'Unpaired';
          const isRunning =
            bot.info.connectionState === 'CONNECTED' ||
            bot.info.connectionState === 'CONNECTING' ||
            bot.info.connectionState === 'QR_REQUIRED' ||
            bot.info.connectionState === 'PAIRING_CODE_REQUIRED' ||
            bot.info.connectionState === 'RECONNECTING';

          return (
            <div
              key={bot.id}
              className={`rounded-xl border p-5 space-y-4 transition-colors ${
                isSelected
                  ? 'border-[#E92E9A]/70 bg-[#141217] shadow-[0_0_24px_rgba(233,46,154,0.08)]'
                  : 'border-[#302833] bg-[#141217]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#302833] pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                  {editingLabelId === bot.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingLabelValue}
                        onChange={(e) => setEditingLabelValue(e.target.value)}
                        className="rounded border border-[#E92E9A] bg-[#09090B] px-2 py-1 text-xs text-[#F6F2F6]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSubmit(bot.id)}
                        className="rounded bg-[#E92E9A] px-2.5 py-1 text-[11px] font-semibold text-[#F6F2F6]"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLabelId(null)}
                        className="text-[11px] text-[#AAA1AC]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#F6F2F6] truncate">
                        {bot.label}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLabelId(bot.id);
                          setEditingLabelValue(bot.label);
                        }}
                        aria-label={`Rename ${bot.label}`}
                        className="text-[#AAA1AC] hover:text-[#F44BAA]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {bot.isDefault && (
                        <span className="rounded border border-[#302833] bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] text-[#AAA1AC]">
                          DEFAULT
                        </span>
                      )}
                      {isSelected && (
                        <span className="rounded border border-[#E92E9A]/45 bg-[#E92E9A]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F44BAA]">
                          ACTIVE CONSOLE
                        </span>
                      )}
                    </div>
                  )}
                  <p className="font-mono text-[11px] text-[#AAA1AC]">
                    ID: {bot.id} · Nomor: <span className="text-[#F6F2F6]">{phoneLabel}</span>
                    {bot.info.connectedName ? ` (${bot.info.connectedName})` : ''}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <BotConnectionStateBadge
                    state={bot.info.connectionState}
                    isMock={false}
                    language={language}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleAccessMode(bot)}
                      title="Klik untuk ganti SELF / PUBLIC"
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        (bot.config.accessMode ?? 'SELF') === 'SELF'
                          ? 'border-[#F0B44D]/45 bg-[#F0B44D]/10 text-[#F0B44D]'
                          : 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
                      }`}
                    >
                      Mode: {bot.config.accessMode ?? 'SELF'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleEnabled(bot)}
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        bot.enabled
                          ? 'border-[#35C98A]/45 bg-[#35C98A]/10 text-[#35C98A]'
                          : 'border-[#302833] bg-[#09090B] text-[#AAA1AC]'
                      }`}
                    >
                      Master Switch: {bot.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div className="rounded border border-[#302833] bg-[#09090B] px-2.5 py-1.5">
                  <p className="text-[#AAA1AC]">Sesi Auth</p>
                  <p className={bot.info.sessionExists ? 'font-semibold text-[#35C98A]' : 'text-[#F0B44D]'}>
                    {bot.info.sessionExists ? 'Tersimpan' : 'Perlu Pairing'}
                  </p>
                </div>
                <div className="rounded border border-[#302833] bg-[#09090B] px-2.5 py-1.5">
                  <p className="text-[#AAA1AC]">Auto Read Story</p>
                  <p className="font-mono text-[#F6F2F6]">{bot.config.autoReadStatus ? 'ON' : 'OFF'}</p>
                </div>
                <div className="rounded border border-[#302833] bg-[#09090B] px-2.5 py-1.5">
                  <p className="text-[#AAA1AC]">Anti-Delete / Edit</p>
                  <p className="font-mono text-[#F6F2F6]">
                    {bot.config.antiDeleteMessage !== false ? 'ON' : 'OFF'} /{' '}
                    {bot.config.antiEditMessage !== false ? 'ON' : 'OFF'}
                  </p>
                </div>
                <div className="rounded border border-[#302833] bg-[#09090B] px-2.5 py-1.5">
                  <p className="text-[#AAA1AC]">Msg In / Out</p>
                  <p className="font-mono text-[#F6F2F6] tabular-nums">
                    {bot.info.stats.messagesIn ?? 0} / {bot.info.stats.messagesOut ?? 0}
                  </p>
                </div>
              </div>

              {bot.info.lastError && (
                <div className="rounded-lg border border-[#F06476]/40 bg-[#F06476]/10 px-3 py-1.5 font-mono text-[11px] text-[#F06476]">
                  {bot.info.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy || isSelected}
                  onClick={() => void onSelectActiveBot(bot.id)}
                  className="rounded-lg border border-[#E92E9A]/45 bg-[#E92E9A]/15 px-3 py-1.5 text-xs font-semibold text-[#F6F2F6] disabled:opacity-45"
                >
                  {isSelected ? 'Sedang Dikontrol' : 'Pilih Bot Ini'}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    await onSelectActiveBot(bot.id);
                    onNavigatePairing();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#302833] bg-[#1C1720] px-2.5 py-1.5 text-xs text-[#F6F2F6] hover:border-[#E92E9A]"
                >
                  <QrCode className="h-3.5 w-3.5 text-[#E92E9A]" />
                  <span>Pairing QR/Kode</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !bot.enabled || bot.info.connectionState === 'CONNECTED'}
                  onClick={() => void handleBotLifecycle(bot, 'start')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#302833] bg-[#1C1720] px-2.5 py-1.5 text-xs text-[#35C98A] disabled:opacity-40"
                >
                  <Play className="h-3 w-3" />
                  <span>Start</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !isRunning}
                  onClick={() => void handleBotLifecycle(bot, 'stop')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#302833] bg-[#1C1720] px-2.5 py-1.5 text-xs text-[#F06476] disabled:opacity-40"
                >
                  <Square className="h-3 w-3" />
                  <span>Stop</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !bot.enabled}
                  onClick={() => void handleBotLifecycle(bot, 'reconnect')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#302833] bg-[#1C1720] px-2.5 py-1.5 text-xs text-[#F6F2F6] disabled:opacity-40"
                >
                  <RotateCw className="h-3 w-3 text-[#F44BAA]" />
                  <span>Reconnect</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmResetSessionBot(bot)}
                  className="rounded-lg border border-[#F0B44D]/40 bg-[#F0B44D]/10 px-2.5 py-1.5 text-xs text-[#F0B44D]"
                >
                  Logout / Reset Sesi
                </button>

                {!bot.isDefault && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmRemoveBot(bot)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#F06476]/45 bg-[#F06476]/10 px-2.5 py-1.5 text-xs text-[#F06476]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Bot</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Global Default Config Editor (Admin Only) */}
      {userRole === 'ADMIN' && globalDraft && (
        <section className="rounded-xl border border-[#302833] bg-[#141217] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302833] pb-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#E92E9A]" />
              <h3 className="font-display text-base font-bold text-[#F6F2F6]">
                Konfigurasi Default Global (Template Bot Baru)
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[#AAA1AC]">
              Pengaturan per-bot tetap bisa override di tab Fitur & Perintah
            </span>
          </div>

          <form onSubmit={(e) => void handleSaveGlobalConfig(e)} className="space-y-4 text-xs">
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {(
                [
                  ['autoReadStatus', 'Auto Read Story'],
                  ['autoLikeStatus', 'Auto Like Story'],
                  ['downloadMediaStatus', 'Download Media Story'],
                  ['sensorNomor', 'Sensor Nomor'],
                  ['antiTelpon', 'Anti-Telpon'],
                  ['autoKickStory', 'Auto Kick Tag Grup'],
                  ['viewOnce', 'View Once Extractor'],
                  ['antiDeleteMessage', 'Anti-Delete Pesan'],
                  ['antiEditMessage', 'Anti-Edit Pesan'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center justify-between rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(globalDraft[field])}
                    onChange={(e) =>
                      setGlobalDraft((prev) => (prev ? { ...prev, [field]: e.target.checked } : prev))
                    }
                    className="accent-[#E92E9A]"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-[#F6F2F6]">
                <span>Mode Akses</span>
                <select
                  value={globalDraft.accessMode ?? 'SELF'}
                  onChange={(e) =>
                    setGlobalDraft((prev) =>
                      prev ? { ...prev, accessMode: e.target.value as 'SELF' | 'PUBLIC' } : prev
                    )
                  }
                  className="rounded border border-[#302833] bg-[#141217] px-2 py-0.5 font-mono text-[11px] text-[#F44BAA]"
                >
                  <option value="SELF">SELF</option>
                  <option value="PUBLIC">PUBLIC</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 text-xs text-[#F0B44D]">
                <input
                  type="checkbox"
                  checked={applyGlobalToExisting}
                  onChange={(e) => setApplyGlobalToExisting(e.target.checked)}
                  className="accent-[#E92E9A]"
                />
                <span>Terapkan juga ke seluruh bot yang sudah terdaftar (overwrite setting fitur per-bot)</span>
              </label>

              <button
                type="submit"
                disabled={busyId === '__global__'}
                className="rounded-lg bg-[#E92E9A] px-4 py-2 font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] disabled:opacity-50"
              >
                Simpan Global Config
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Confirmation Modals */}
      {confirmResetSessionBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F0B44D]/50 bg-[#141217] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#F0B44D]">
              <ShieldAlert className="h-5 w-5" />
              <h4 className="font-display text-base font-bold text-[#F6F2F6]">
                Logout & Hapus Sesi "{confirmResetSessionBot.label}"?
              </h4>
            </div>
            <p className="text-xs text-[#AAA1AC]">
              Hanya folder sesi auth untuk bot <strong>{confirmResetSessionBot.id}</strong> yang akan dihapus. Nomor bot lainnya tidak akan terpengaruh.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetSessionBot(null)}
                className="rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-2 text-xs text-[#AAA1AC]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteSessionConfirmed()}
                className="rounded-lg bg-[#F0B44D] px-4 py-2 text-xs font-semibold text-[#09090B]"
              >
                Ya, Logout & Hapus Sesi
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmRemoveBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#F06476]/50 bg-[#141217] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#F06476]">
              <Trash2 className="h-5 w-5" />
              <h4 className="font-display text-base font-bold text-[#F6F2F6]">
                Hapus Permanen "{confirmRemoveBot.label}"?
              </h4>
            </div>
            <p className="text-xs text-[#AAA1AC]">
              Tindakan ini menghentikan socket WhatsApp dan menghapus seluruh workspace & sesi auth di <code className="font-mono">{confirmRemoveBot.workspaceDir}</code>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveBot(null)}
                className="rounded-lg border border-[#302833] bg-[#1C1720] px-4 py-2 text-xs text-[#AAA1AC]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleRemoveBotConfirmed()}
                className="rounded-lg bg-[#F06476] px-4 py-2 text-xs font-semibold text-[#F6F2F6]"
              >
                Ya, Hapus Bot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
