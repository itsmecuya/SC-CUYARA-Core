import React, { useEffect, useState } from 'react';
import type {
  AccessControlRule,
  AccountConfig,
  AutoResponderRule,
  ChatFilterMode,
  CommandAlias,
  KeywordMatchMode,
  MediaAttachment,
  ProcessedMediaItem,
  V2PluginDeclaration,
  WhatsAppAccount,
} from '../core/types';
import { V2BoundaryEngine, type DispatchOutcome } from '../core/v2Adapter';
import {
  createAutoResponderRule,
  evaluateAutoResponderMatch,
  type AutoResponderEvaluation,
} from '../core/autoResponder';
import { createProcessedMediaItem } from '../core/mediaGallery';
import {
  ShieldCheck,
  AlertTriangle,
  Play,
  Ban,
  Search,
  Filter,
  Clock,
  MessageSquareReply,
  Plus,
  Trash2,
  Image as ImageIcon,
  Images,
  Video,
  Cpu,
  Wrench,
  Terminal,
} from 'lucide-react';
import { PulseStatusDot } from './StatusPrimitives';
import { MediaAttachmentPicker } from './MediaAttachmentPicker';
import { MediaGalleryPanel } from './MediaGalleryPanel';

interface BotControlsViewProps {
  accounts: WhatsAppAccount[];
  selectedAccountId?: string | null;
  plugins: V2PluginDeclaration[];
  accessRules: AccessControlRule[];
  autoResponderRules: AutoResponderRule[];
  mediaGalleryItems: ProcessedMediaItem[];
  onTogglePlugin: (name: string) => void;
  onUpdateAccountConfig: (accountId: string, patch: Partial<AccountConfig>) => void;
  onCreateAutoResponder: (rule: AutoResponderRule) => void;
  onToggleAutoResponder: (ruleId: string) => void;
  onDeleteAutoResponder: (ruleId: string) => void;
  onRecordAutoResponderHit: (ruleId: string) => void;
  onRecordProcessedMedia: (item: ProcessedMediaItem) => void;
  onResendMedia: (
    item: ProcessedMediaItem,
    accountId: string,
    targetJid: string,
    caption: string
  ) => void;
  onDeleteMediaHistoryItem: (id: string) => void;
  onRecordLog: (accountId: string | null, severity: 'INFO' | 'WARN' | 'ERROR', message: string) => void;
}

const FILTER_MODES: ChatFilterMode[] = ['ALL', 'WHITELIST', 'BLACKLIST'];
const PLUGIN_CATEGORIES = ['all', 'core', 'system', 'owner'] as const;
const MATCH_MODES: KeywordMatchMode[] = ['CONTAINS', 'EXACT', 'STARTS_WITH', 'REGEX'];

export const BotControlsView: React.FC<BotControlsViewProps> = ({
  accounts,
  selectedAccountId: externalSelectedAccountId,
  plugins,
  accessRules,
  autoResponderRules,
  mediaGalleryItems,
  onTogglePlugin,
  onUpdateAccountConfig,
  onCreateAutoResponder,
  onToggleAutoResponder,
  onDeleteAutoResponder,
  onRecordAutoResponderHit,
  onRecordProcessedMedia,
  onResendMedia,
  onDeleteMediaHistoryItem,
  onRecordLog,
}) => {
  const [activeTab, setActiveTab] = useState<'V2_BOUNDARY' | 'AUTO_RESPONDER' | 'MEDIA_GALLERY'>(
    'V2_BOUNDARY'
  );
  const [engine] = useState(() => new V2BoundaryEngine({ v2SourceAvailable: false }));
  const [cooldownTracker] = useState(() => new Map<string, number>());

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    externalSelectedAccountId ?? accounts[0]?.id ?? ''
  );
  const [testMessageId, setTestMessageId] = useState('wa_msg_001');
  const [testMessageText, setTestMessageText] = useState('.m');
  const [senderJid, setSenderJid] = useState(
    accessRules[0]?.jid ?? '6280000000001@s.whatsapp.net'
  );
  const [fromHostJs, setFromHostJs] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<DispatchOutcome | null>(null);

  const [pluginQuery, setPluginQuery] = useState('');
  const [pluginCategory, setPluginCategory] = useState<(typeof PLUGIN_CATEGORIES)[number]>('all');

  const activeAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? accounts[0] ?? null;

  const [jidListDraft, setJidListDraft] = useState('');
  const [cooldownDraft, setCooldownDraft] = useState('0');
  const [maintenanceMsgDraft, setMaintenanceMsgDraft] = useState(
    activeAccount?.config.maintenanceMessage ?? ''
  );
  const [aliasInput, setAliasInput] = useState('');
  const [aliasTargetInput, setAliasTargetInput] = useState('');
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [filterSavedNote, setFilterSavedNote] = useState<string | null>(null);

  // Auto-Responder form state
  const [arName, setArName] = useState('');
  const [arAccountId, setArAccountId] = useState('ALL');
  const [arMatchMode, setArMatchMode] = useState<KeywordMatchMode>('CONTAINS');
  const [arPattern, setArPattern] = useState('');
  const [arCaseSensitive, setArCaseSensitive] = useState(false);
  const [arReplyText, setArReplyText] = useState('');
  const [arMedia, setArMedia] = useState<MediaAttachment | null>(null);
  const [arCooldown, setArCooldown] = useState('15');
  const [arIgnoreGroups, setArIgnoreGroups] = useState(true);
  const [arFormError, setArFormError] = useState<string | null>(null);

  // Auto-Responder simulator state
  const [simAccountId, setSimAccountId] = useState(accounts[0]?.id ?? 'acc_primary');
  const [simSenderJid, setSimSenderJid] = useState('6281299998888@s.whatsapp.net');
  const [simIncomingText, setSimIncomingText] = useState('harga');
  const [simOutcome, setSimOutcome] = useState<AutoResponderEvaluation | null>(null);

  useEffect(() => {
    if (externalSelectedAccountId && accounts.some((a) => a.id === externalSelectedAccountId)) {
      setSelectedAccountId(externalSelectedAccountId);
      setSimAccountId(externalSelectedAccountId);
    }
  }, [externalSelectedAccountId, accounts]);

  useEffect(() => {
    if (!activeAccount) return;
    const list =
      activeAccount.config.chatFilterMode === 'BLACKLIST'
        ? activeAccount.config.blockedJids
        : activeAccount.config.allowedJids;
    setJidListDraft(list.join(', '));
    setCooldownDraft(String(activeAccount.config.cooldownSeconds));
    setMaintenanceMsgDraft(activeAccount.config.maintenanceMessage);
    setFilterSavedNote(null);
  }, [
    activeAccount?.id,
    activeAccount?.config.chatFilterMode,
    activeAccount?.config.cooldownSeconds,
    activeAccount?.config.maintenanceMessage,
  ]);

  const handleSaveFilterAndCooldown = (nextMode?: ChatFilterMode) => {
    if (!activeAccount) return;
    const mode = nextMode ?? activeAccount.config.chatFilterMode;
    const parsedJids = jidListDraft
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedCooldown = Math.max(0, Math.floor(Number(cooldownDraft) || 0));

    onUpdateAccountConfig(activeAccount.id, {
      chatFilterMode: mode,
      ...(mode === 'WHITELIST'
        ? { allowedJids: parsedJids }
        : mode === 'BLACKLIST'
        ? { blockedJids: parsedJids }
        : {}),
      cooldownSeconds: parsedCooldown,
    });
    setFilterSavedNote(`Saved guard policy for ${activeAccount.label} (${mode}, ${parsedCooldown}s).`);
  };

  const handleToggleMaintenance = () => {
    if (!activeAccount) return;
    const nextMaint = !activeAccount.config.maintenanceMode;
    onUpdateAccountConfig(activeAccount.id, {
      maintenanceMode: nextMaint,
      maintenanceMessage: maintenanceMsgDraft,
    });
    setFilterSavedNote(
      `${activeAccount.label}: Mode Maintenance ${nextMaint ? 'DIAKTIFKAN' : 'DINONAKTIFKAN'}.`
    );
  };

  const handleSaveMaintenanceMessage = () => {
    if (!activeAccount) return;
    onUpdateAccountConfig(activeAccount.id, {
      maintenanceMessage: maintenanceMsgDraft,
    });
    setFilterSavedNote(`Pesan Maintenance untuk ${activeAccount.label} disimpan.`);
  };

  const handleAddAlias = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    setAliasError(null);
    const cleanAlias = aliasInput.trim().replace(/^[^\w]+/, '');
    const cleanTarget = aliasTargetInput.trim().replace(/^[^\w]+/, '');
    if (!cleanAlias || !cleanTarget) {
      setAliasError('Isi shortcut alias dan command tujuan (mis. m → menu).');
      return;
    }
    if (
      activeAccount.config.commandAliases.some(
        (a) => a.alias.toLowerCase() === cleanAlias.toLowerCase()
      )
    ) {
      setAliasError(`Alias "${cleanAlias}" sudah terdaftar pada akun ini.`);
      return;
    }
    const nextAlias: CommandAlias = {
      id: `alias_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      alias: cleanAlias,
      targetCommand: cleanTarget,
      enabled: true,
    };
    onUpdateAccountConfig(activeAccount.id, {
      commandAliases: [...activeAccount.config.commandAliases, nextAlias],
    });
    setAliasInput('');
    setAliasTargetInput('');
  };

  const handleToggleAlias = (aliasId: string) => {
    if (!activeAccount) return;
    onUpdateAccountConfig(activeAccount.id, {
      commandAliases: activeAccount.config.commandAliases.map((a) =>
        a.id === aliasId ? { ...a, enabled: !a.enabled } : a
      ),
    });
  };

  const handleDeleteAlias = (aliasId: string) => {
    if (!activeAccount) return;
    onUpdateAccountConfig(activeAccount.id, {
      commandAliases: activeAccount.config.commandAliases.filter((a) => a.id !== aliasId),
    });
  };

  const runBoundaryTest = () => {
    const accountId = activeAccount?.id ?? 'acc_primary';
    const outcome = engine.deliverRawBaileysMessage({
      accountId,
      rawMessage: {
        key: {
          id: testMessageId.trim() || 'wa_msg_001',
          remoteJid: senderJid.trim(),
        },
        text: testMessageText.trim() || `${activeAccount?.config.prefix ?? '.'}menu`,
      },
      accessRules,
      fromHostJsLoader: fromHostJs,
      accountConfig: activeAccount?.config,
    });
    setLastOutcome(outcome);
    const blocked =
      outcome.blockedAsDuplicate ||
      outcome.blockedAsCompetingHostPath ||
      outcome.blockedBySelfMode ||
      outcome.blockedByMaintenance ||
      outcome.blockedByFilter ||
      outcome.blockedByCooldown;
    onRecordLog(accountId, blocked ? 'WARN' : 'INFO', outcome.reason);
  };

  const handleAddAutoResponder = (e: React.FormEvent) => {
    e.preventDefault();
    setArFormError(null);
    try {
      const rule = createAutoResponderRule({
        name: arName,
        accountId: arAccountId,
        matchMode: arMatchMode,
        pattern: arPattern,
        caseSensitive: arCaseSensitive,
        replyText: arReplyText,
        media: arMedia,
        cooldownSeconds: Number(arCooldown) || 0,
        ignoreGroups: arIgnoreGroups,
      });
      onCreateAutoResponder(rule);
      onRecordLog(
        arAccountId === 'ALL' ? null : arAccountId,
        'INFO',
        `Added Auto-Responder rule "${rule.name}" (${rule.matchMode}: "${rule.pattern}"${rule.media ? `, media=${rule.media.kind}` : ''}).`
      );
      setArName('');
      setArPattern('');
      setArReplyText('');
      setArMedia(null);
    } catch (err) {
      setArFormError(err instanceof Error ? err.message : 'Aturan tidak valid.');
    }
  };

  const handleRunAutoResponderSim = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAcc = accounts.find((a) => a.id === simAccountId) ?? accounts[0] ?? null;
    const outcome = evaluateAutoResponderMatch({
      rules: autoResponderRules,
      account: targetAcc,
      accountId: targetAcc?.id ?? simAccountId,
      senderJid: simSenderJid,
      incomingText: simIncomingText,
      cooldownTracker,
    });
    setSimOutcome(outcome);
    if (outcome.matched && outcome.rule) {
      onRecordAutoResponderHit(outcome.rule.id);
      if (outcome.media) {
        onRecordProcessedMedia(
          createProcessedMediaItem({
            media: outcome.media,
            source: 'AUTO_RESPONDER',
            sourceLabel: outcome.rule.name,
            accountId: targetAcc?.id ?? simAccountId,
            targetJid: simSenderJid,
            caption: outcome.resolvedReply,
          })
        );
      }
    }
    onRecordLog(
      targetAcc?.id ?? null,
      outcome.blockedByCooldown || outcome.blockedByGroupPolicy ? 'WARN' : 'INFO',
      `Auto-Responder sim: ${outcome.reason}`
    );
  };

  const filteredPlugins = plugins.filter((plugin) => {
    if (pluginCategory !== 'all' && plugin.category.toLowerCase() !== pluginCategory) {
      return false;
    }
    if (
      pluginQuery.trim() &&
      !plugin.name.toLowerCase().includes(pluginQuery.trim().toLowerCase()) &&
      !plugin.category.toLowerCase().includes(pluginQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Bot Controls Section"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-[#302833] bg-[#141217] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'V2_BOUNDARY'}
          onClick={() => setActiveTab('V2_BOUNDARY')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'V2_BOUNDARY'
              ? 'bg-[#E92E9A] text-[#F6F2F6]'
              : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          <span>V2 Boundary &amp; Plugins</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'AUTO_RESPONDER'}
          onClick={() => setActiveTab('AUTO_RESPONDER')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'AUTO_RESPONDER'
              ? 'bg-[#E92E9A] text-[#F6F2F6]'
              : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
          }`}
        >
          <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Auto-Responder Tanpa AI ({autoResponderRules.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'MEDIA_GALLERY'}
          onClick={() => setActiveTab('MEDIA_GALLERY')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'MEDIA_GALLERY'
              ? 'bg-[#E92E9A] text-[#F6F2F6]'
              : 'text-[#AAA1AC] hover:text-[#F6F2F6]'
          }`}
        >
          <Images className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Media Gallery ({mediaGalleryItems.length})</span>
        </button>
      </div>

      {activeTab === 'V2_BOUNDARY' ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                  CUYARA V2 Source Integration Boundary
                </h2>
                <p className="mt-1 text-xs text-[#AAA1AC]">
                  Enforces the static audit contract without modifying or fabricating V2 bot files.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0B44D] shrink-0">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>Pending Verbatim V2 Source</span>
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-4 space-y-2 text-xs">
                <p className="font-medium text-[#F6F2F6]">Expected V2 Module Contracts</p>
                <p className="font-mono text-[#AAA1AC]">src/handler.js → exports messageHandler</p>
                <p className="font-mono text-[#AAA1AC]">src/lib/core/plugins.js → exports getAllPlugins()</p>
                <p className="font-mono text-[#AAA1AC]">Plugin shape → &#123; config, handler &#125;</p>
              </div>
              <div className="rounded-lg border border-[#302833] bg-[#09090B] p-4 space-y-2 text-xs">
                <p className="font-medium text-[#F6F2F6]">Runtime Safety Guarantees</p>
                <p className="text-[#AAA1AC]">• Raw Baileys messages delivered untouched to messageHandler</p>
                <p className="text-[#AAA1AC]">• Competing plugins/utama/lib/host.js dispatch path blocked</p>
                <p className="text-[#AAA1AC]">• Story automation features explicitly excluded</p>
              </div>
            </div>
          </section>

          {/* Per-Account Chat Filter & Anti-Spam Cooldown */}
          {activeAccount && (
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
              <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                    Chat Whitelist / Blacklist &amp; Command Cooldown
                  </h3>
                  <p className="text-xs text-[#AAA1AC]">
                    Filter allowed or blocked JIDs and enforce anti-spam rate limits for{' '}
                    <span className="text-[#F6F2F6] font-medium">{activeAccount.label}</span>.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="guard-account-select" className="sr-only">
                    Account for Filter and Cooldown
                  </label>
                  <select
                    id="guard-account-select"
                    value={activeAccount.id}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <Filter className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                    <span className="text-xs font-medium text-[#AAA1AC]">Chat Filter Mode:</span>
                    {FILTER_MODES.map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSaveFilterAndCooldown(mode)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          activeAccount.config.chatFilterMode === mode
                            ? 'border-[#E92E9A] bg-[#E92E9A]/20 text-[#F6F2F6]'
                            : 'border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label htmlFor="jid-filter-list" className="block text-xs font-medium text-[#AAA1AC]">
                      {activeAccount.config.chatFilterMode === 'BLACKLIST'
                        ? 'Blocked JIDs (comma or newline separated)'
                        : 'Allowed / Filtered JIDs (comma or newline separated)'}
                    </label>
                    <textarea
                      id="jid-filter-list"
                      rows={2}
                      value={jidListDraft}
                      onChange={(e) => setJidListDraft(e.target.value)}
                      disabled={activeAccount.config.chatFilterMode === 'ALL'}
                      placeholder="6281200000001@s.whatsapp.net, 120363000000000001@g.us"
                      className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] disabled:opacity-50 focus:border-[#E92E9A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 lg:col-span-5">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                    <label htmlFor="cooldown-seconds-input" className="text-xs font-medium text-[#AAA1AC]">
                      Command Cooldown per Sender (seconds)
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="cooldown-seconds-input"
                      type="number"
                      min={0}
                      max={3600}
                      value={cooldownDraft}
                      onChange={(e) => setCooldownDraft(e.target.value)}
                      className="w-24 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] tabular-nums focus:border-[#E92E9A] focus:outline-none"
                    />
                    {[0, 5, 15, 30].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setCooldownDraft(String(sec))}
                        className={`rounded-md border px-2 py-1 font-mono text-xs ${
                          cooldownDraft === String(sec)
                            ? 'border-[#E92E9A] bg-[#E92E9A]/20 text-[#F6F2F6]'
                            : 'border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveFilterAndCooldown()}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
                  >
                    <span>Save Guard Policy</span>
                  </button>
                  {filterSavedNote && (
                    <p className="text-xs text-[#35C98A]">{filterSavedNote}</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Mode Maintenance Sekali Klik & Command Alias (#5) */}
          {activeAccount && (
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 space-y-5">
              <div className="flex flex-col gap-3 border-b border-[#302833] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                    Mode Maintenance / Away &amp; Command Alias
                  </h3>
                  <p className="text-xs text-[#AAA1AC]">
                    Aktifkan mode perbaikan sekali klik (hanya OWNER yang tetap bisa akses) dan atur shortcut alias command untuk{' '}
                    <span className="font-medium text-[#F6F2F6]">{activeAccount.label}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleMaintenance}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors shrink-0 ${
                    activeAccount.config.maintenanceMode
                      ? 'border-[#F0B44D]/60 bg-[#F0B44D]/20 text-[#F0B44D]'
                      : 'border-[#302833] bg-[#1C1720] text-[#F6F2F6] hover:border-[#E92E9A]/60'
                  }`}
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {activeAccount.config.maintenanceMode
                      ? 'Maintenance: AKTIF (Klik Nonaktifkan)'
                      : 'Aktifkan Mode Maintenance'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Maintenance Message */}
                <div className="space-y-3 lg:col-span-5">
                  <label
                    htmlFor="maintenance-away-message"
                    className="block text-xs font-medium text-[#AAA1AC]"
                  >
                    Pesan Otomatis Saat Maintenance Mode Aktif
                  </label>
                  <textarea
                    id="maintenance-away-message"
                    rows={3}
                    value={maintenanceMsgDraft}
                    onChange={(e) => setMaintenanceMsgDraft(e.target.value)}
                    placeholder="Maaf, bot sedang maintenance sementara. Hanya OWNER yang dapat mengakses perintah."
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#AAA1AC]">
                      Role <span className="font-mono text-[#35C98A]">OWNER</span> tetap bypass.
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveMaintenanceMessage}
                      className="rounded-lg border border-[#302833] bg-[#1C1720] px-3 py-1.5 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60"
                    >
                      Simpan Pesan Away
                    </button>
                  </div>
                </div>

                {/* Command Alias Studio */}
                <div className="space-y-3 lg:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                      <span className="text-xs font-medium text-[#F6F2F6]">
                        Command Alias ({activeAccount.config.commandAliases.length})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#AAA1AC]">
                      Prefix aktif: {activeAccount.config.prefix}
                    </span>
                  </div>

                  <form onSubmit={handleAddAlias} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={aliasInput}
                      onChange={(e) => setAliasInput(e.target.value)}
                      placeholder={`Shortcut (mis. m)`}
                      aria-label="Shortcut alias"
                      className="flex-1 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={aliasTargetInput}
                      onChange={(e) => setAliasTargetInput(e.target.value)}
                      placeholder="Command tujuan (mis. menu)"
                      aria-label="Command tujuan"
                      className="flex-1 rounded-lg border border-[#302833] bg-[#09090B] px-3 py-1.5 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#E92E9A] px-3.5 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah Alias</span>
                    </button>
                  </form>

                  {aliasError && (
                    <p role="alert" className="text-xs font-medium text-[#F06476]">
                      {aliasError}
                    </p>
                  )}

                  {activeAccount.config.commandAliases.length === 0 ? (
                    <p className="rounded-lg border border-[#302833]/80 bg-[#09090B] px-3 py-4 text-center text-xs text-[#AAA1AC]">
                      Belum ada command alias pada akun ini.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#302833] rounded-lg border border-[#302833] bg-[#09090B]">
                      {activeAccount.config.commandAliases.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                        >
                          <div className="font-mono text-[#F6F2F6]">
                            <span className="text-[#F44BAA]">
                              {activeAccount.config.prefix}
                              {item.alias}
                            </span>{' '}
                            <span className="text-[#AAA1AC]">→</span>{' '}
                            <span className="text-[#35C98A]">
                              {activeAccount.config.prefix}
                              {item.targetCommand}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleAlias(item.id)}
                              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                item.enabled
                                  ? 'border-[#35C98A]/40 bg-[#35C98A]/10 text-[#35C98A]'
                                  : 'border-[#302833] bg-[#141217] text-[#AAA1AC]'
                              }`}
                            >
                              {item.enabled ? 'Aktif' : 'Nonaktif'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAlias(item.id)}
                              aria-label={`Hapus alias ${item.alias}`}
                              className="rounded p-1 text-[#AAA1AC] hover:text-[#F06476]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6">
              <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                Single-Dispatch &amp; Guard Test
              </h3>
              <p className="mt-1 text-xs text-[#AAA1AC]">
                Verify duplicate message blocking, competing host.js path guard, Self-Only mode, JID filter, and Cooldown.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="dispatch-account" className="block text-xs font-medium text-[#AAA1AC]">
                    Target Account Context
                  </label>
                  <select
                    id="dispatch-account"
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label} ({acc.config.selfMode ? 'Self-Only' : 'Public'} · {acc.config.chatFilterMode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="dispatch-msg-id" className="block text-xs font-medium text-[#AAA1AC]">
                      Baileys Message ID
                    </label>
                    <input
                      id="dispatch-msg-id"
                      type="text"
                      value={testMessageId}
                      onChange={(e) => setTestMessageId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="dispatch-sender-jid" className="block text-xs font-medium text-[#AAA1AC]">
                      Sender JID
                    </label>
                    <input
                      id="dispatch-sender-jid"
                      type="text"
                      value={senderJid}
                      onChange={(e) => setSenderJid(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="dispatch-msg-text" className="block text-xs font-medium text-[#AAA1AC]">
                    Command / Message Text (uji alias seperti {activeAccount?.config.prefix ?? '.'}m)
                  </label>
                  <input
                    id="dispatch-msg-text"
                    type="text"
                    value={testMessageText}
                    onChange={(e) => setTestMessageText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[#AAA1AC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fromHostJs}
                    onChange={(e) => setFromHostJs(e.target.checked)}
                    className="h-4 w-4 rounded border-[#302833] accent-[#E92E9A]"
                  />
                  <span>Simulate competing plugins/utama/lib/host.js listener</span>
                </label>

                <button
                  type="button"
                  onClick={runBoundaryTest}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Test Boundary Dispatch</span>
                </button>

                {lastOutcome && (
                  <div className="mt-3 rounded-lg border border-[#302833] bg-[#09090B] p-3 text-xs space-y-1">
                    <p className="font-medium text-[#F6F2F6]">{lastOutcome.reason}</p>
                    <p className="font-mono text-[#AAA1AC]">
                      accessLevel={lastOutcome.preservedMetadata.accessLevel} · maintenanceBlocked=
                      {String(lastOutcome.blockedByMaintenance)} · filterBlocked=
                      {String(lastOutcome.blockedByFilter)} · cooldownBlocked=
                      {String(lastOutcome.blockedByCooldown)}
                    </p>
                    {lastOutcome.resolvedAlias && (
                      <p className="font-mono text-[#35C98A]">
                        Alias resolved: {lastOutcome.resolvedAlias.alias} →{' '}
                        {lastOutcome.resolvedAlias.rewrittenText}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 border-b border-[#302833] pb-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                    Contract Plugin Registry ({filteredPlugins.length}/{plugins.length})
                  </h3>
                  <p className="text-xs text-[#AAA1AC]">
                    Search and filter contract plugins awaiting getAllPlugins() mount
                  </p>
                </div>
                <ShieldCheck className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
              </div>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#AAA1AC]"
                    aria-hidden="true"
                  />
                  <label htmlFor="plugin-search-input" className="sr-only">
                    Search plugins
                  </label>
                  <input
                    id="plugin-search-input"
                    type="search"
                    value={pluginQuery}
                    onChange={(e) => setPluginQuery(e.target.value)}
                    placeholder="Search plugin name or category..."
                    className="w-full rounded-lg border border-[#302833] bg-[#09090B] pl-8 pr-3 py-1.5 text-xs text-[#F6F2F6] placeholder-[#AAA1AC]/60 focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {PLUGIN_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setPluginCategory(category)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize ${
                        pluginCategory === category
                          ? 'border-[#E92E9A] bg-[#E92E9A]/20 text-[#F6F2F6]'
                          : 'border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPlugins.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#AAA1AC]">
                  No plugins match &ldquo;{pluginQuery}&rdquo;.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-[#302833]">
                  {filteredPlugins.map((plugin) => (
                    <div key={plugin.name} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-medium text-[#F6F2F6]">{plugin.name}</p>
                        <p className="text-xs text-[#AAA1AC]">
                          {plugin.category} · accessLevel={plugin.accessLevel} · isOwner=
                          {String(plugin.isOwner)} · isPartner={String(plugin.isPartner)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTogglePlugin(plugin.name)}
                        aria-label={`Toggle plugin ${plugin.name}`}
                        className={`inline-flex min-h-[34px] items-center gap-2 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          plugin.enabled
                            ? 'bg-[#35C98A]/15 text-[#35C98A] border border-[#35C98A]/40'
                            : 'bg-[#1C1720] text-[#AAA1AC] border border-[#302833]'
                        }`}
                      >
                        <PulseStatusDot
                          active={plugin.enabled}
                          tone={plugin.enabled ? 'success' : 'muted'}
                        />
                        <span>{plugin.enabled ? 'Enabled' : 'Disabled'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center gap-2 text-xs text-[#AAA1AC]">
                <Ban className="h-3.5 w-3.5 text-[#F06476]" aria-hidden="true" />
                <span>Story viewing, downloading, and status-posting modules are excluded.</span>
              </div>
            </section>
          </div>
        </div>
      ) : activeTab === 'AUTO_RESPONDER' ? (
        /* Auto-Responder & Keyword/Regex Trigger Tanpa AI + Media Foto/Gambar/Video */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Tambah Aturan Auto-Responder
            </h2>
            <p className="mt-1 text-xs text-[#AAA1AC]">
              Balas otomatis berbasis kata kunci atau REGEX tanpa AI, lengkap dengan anti-loop cooldown per pengirim dan lampiran foto/video.
            </p>

            <form onSubmit={handleAddAutoResponder} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="ar-name" className="block text-xs font-medium text-[#AAA1AC]">
                  Nama Aturan
                </label>
                <input
                  id="ar-name"
                  type="text"
                  value={arName}
                  onChange={(e) => setArName(e.target.value)}
                  placeholder="mis. Katalog Produk & Foto"
                  className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ar-account" className="block text-xs font-medium text-[#AAA1AC]">
                    Akun Target
                  </label>
                  <select
                    id="ar-account"
                    value={arAccountId}
                    onChange={(e) => setArAccountId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  >
                    <option value="ALL">Semua Akun</option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ar-match-mode" className="block text-xs font-medium text-[#AAA1AC]">
                    Mode Pencocokan
                  </label>
                  <select
                    id="ar-match-mode"
                    value={arMatchMode}
                    onChange={(e) => setArMatchMode(e.target.value as KeywordMatchMode)}
                    className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  >
                    {MATCH_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ar-pattern" className="block text-xs font-medium text-[#AAA1AC]">
                  Kata Kunci / Pola {arMatchMode === 'REGEX' ? '(Regex)' : ''}
                </label>
                <input
                  id="ar-pattern"
                  type="text"
                  value={arPattern}
                  onChange={(e) => setArPattern(e.target.value)}
                  placeholder={arMatchMode === 'REGEX' ? '^(harga|katalog|order)$' : 'harga'}
                  className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ar-reply" className="block text-xs font-medium text-[#AAA1AC]">
                  Teks Balasan (mendukung &#123;pengirim&#125;, &#123;akun&#125;, &#123;jam&#125;)
                </label>
                <textarea
                  id="ar-reply"
                  rows={2}
                  value={arReplyText}
                  onChange={(e) => setArReplyText(e.target.value)}
                  placeholder="Halo {pengirim}, berikut daftar harga dari {akun}..."
                  className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                />
              </div>

              <MediaAttachmentPicker
                value={arMedia}
                onChange={setArMedia}
                label="Lampiran Foto / Gambar / Video Balasan (Opsional)"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                <div>
                  <label htmlFor="ar-cooldown" className="block text-xs font-medium text-[#AAA1AC]">
                    Cooldown Anti-Loop (detik)
                  </label>
                  <input
                    id="ar-cooldown"
                    type="number"
                    min={0}
                    max={3600}
                    value={arCooldown}
                    onChange={(e) => setArCooldown(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-[#F6F2F6]">
                    <input
                      type="checkbox"
                      checked={arIgnoreGroups}
                      onChange={(e) => setArIgnoreGroups(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#E92E9A]"
                    />
                    <span>Abaikan Grup (@g.us)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[#F6F2F6]">
                    <input
                      type="checkbox"
                      checked={arCaseSensitive}
                      onChange={(e) => setArCaseSensitive(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#E92E9A]"
                    />
                    <span>Case Sensitive</span>
                  </label>
                </div>
              </div>

              {arFormError && (
                <p role="alert" className="text-xs font-medium text-[#F06476]">
                  {arFormError}
                </p>
              )}

              <button
                type="submit"
                className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan Aturan Auto-Responder</span>
              </button>
            </form>
          </section>

          <div className="space-y-6 lg:col-span-7">
            {/* Simulator Tester */}
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
              <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                Simulator Trigger Auto-Responder (Tanpa AI)
              </h3>
              <p className="mt-0.5 text-xs text-[#AAA1AC]">
                Uji pesan masuk untuk memastikan kata kunci, anti-loop cooldown, dan lampiran foto/video bekerja sesuai aturan.
              </p>

              <form onSubmit={handleRunAutoResponderSim} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="sim-account" className="block text-xs font-medium text-[#AAA1AC]">
                      Akun Penerima
                    </label>
                    <select
                      id="sim-account"
                      value={simAccountId}
                      onChange={(e) => setSimAccountId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-2.5 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sim-sender" className="block text-xs font-medium text-[#AAA1AC]">
                      JID Pengirim
                    </label>
                    <input
                      id="sim-sender"
                      type="text"
                      value={simSenderJid}
                      onChange={(e) => setSimSenderJid(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sim-text" className="block text-xs font-medium text-[#AAA1AC]">
                      Pesan Masuk
                    </label>
                    <input
                      id="sim-text"
                      type="text"
                      value={simIncomingText}
                      onChange={(e) => setSimIncomingText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E92E9A]/60 bg-[#1C1720] px-4 py-1.5 text-xs font-semibold text-[#F6F2F6] hover:bg-[#E92E9A]/20"
                >
                  <Play className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
                  <span>Tes Trigger Sekarang</span>
                </button>
              </form>

              {simOutcome && (
                <div className="mt-4 rounded-lg border border-[#302833] bg-[#09090B] p-3.5 space-y-2 text-xs">
                  <p
                    className={`font-semibold ${
                      simOutcome.matched
                        ? 'text-[#35C98A]'
                        : simOutcome.blockedByCooldown || simOutcome.blockedByGroupPolicy
                        ? 'text-[#F0B44D]'
                        : 'text-[#AAA1AC]'
                    }`}
                  >
                    {simOutcome.reason}
                  </p>
                  {simOutcome.matched && (
                    <>
                      <p className="rounded border border-[#302833] bg-[#141217] px-3 py-2 text-[#F6F2F6]">
                        {simOutcome.resolvedReply || '(Hanya lampiran media tanpa teks)'}
                      </p>
                      {simOutcome.media && (
                        <div className="flex items-center gap-3 rounded border border-[#302833] bg-[#141217] p-2">
                          <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-[#302833]">
                            {simOutcome.media.kind === 'VIDEO' ? (
                              <video
                                src={simOutcome.media.sourceUrl}
                                controls
                                muted
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <img
                                src={simOutcome.media.sourceUrl}
                                alt={simOutcome.media.fileName}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-[#F44BAA]">
                            [{simOutcome.media.kind}] {simOutcome.media.fileName}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>

            {/* Rules List */}
            <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
              <div className="border-b border-[#302833] pb-3">
                <h3 className="font-display text-base font-semibold text-[#F6F2F6]">
                  Daftar Aturan Auto-Responder ({autoResponderRules.length})
                </h3>
                <p className="text-xs text-[#AAA1AC]">
                  Urutan dievaluasi dari atas ke bawah; setiap aturan melindungi dari reply-loop dengan cooldown.
                </p>
              </div>

              {autoResponderRules.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#AAA1AC]">
                  Belum ada aturan auto-responder.
                </p>
              ) : (
                <div className="divide-y divide-[#302833]">
                  {autoResponderRules.map((rule) => (
                    <div key={rule.id} className="space-y-2 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-[#F6F2F6]">{rule.name}</h4>
                          <span className="rounded border border-[#302833] bg-[#09090B] px-2 py-0.5 font-mono text-[10px] text-[#F44BAA]">
                            {rule.matchMode}: {rule.pattern}
                          </span>
                          {rule.media && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#35C98A]/40 bg-[#35C98A]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#35C98A]">
                              {rule.media.kind === 'VIDEO' ? (
                                <Video className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <ImageIcon className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{rule.media.kind}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleAutoResponder(rule.id)}
                            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                              rule.enabled
                                ? 'border-[#35C98A]/40 bg-[#35C98A]/10 text-[#35C98A]'
                                : 'border-[#302833] bg-[#1C1720] text-[#AAA1AC]'
                            }`}
                          >
                            <PulseStatusDot
                              active={rule.enabled}
                              tone={rule.enabled ? 'success' : 'muted'}
                            />
                            <span>{rule.enabled ? 'Aktif' : 'Nonaktif'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAutoResponder(rule.id)}
                            aria-label={`Hapus aturan ${rule.name}`}
                            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md border border-[#302833] bg-[#1C1720] text-[#AAA1AC] hover:text-[#F06476]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#F6F2F6]">{rule.replyText}</p>
                      <p className="font-mono text-[11px] text-[#AAA1AC]">
                        Akun: {rule.accountId} · Cooldown: {rule.cooldownSeconds}s ·{' '}
                        {rule.ignoreGroups ? 'Private Chat Only' : 'Semua Chat'} · Hit: {rule.hitCount}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <MediaGalleryPanel
          items={mediaGalleryItems}
          accounts={accounts}
          onAddManualMedia={onRecordProcessedMedia}
          onResendMedia={onResendMedia}
          onDeleteMediaHistoryItem={onDeleteMediaHistoryItem}
        />
      )}
    </div>
  );
};
