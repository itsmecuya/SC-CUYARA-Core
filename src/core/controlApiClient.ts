import {
  buildAuthenticatedMediaUrl,
  getApiUrl,
  getAuthHeaders,
  getDashboardToken,
  getLocalEmbeddedUnavailableError,
  getLocalRuntimeStatus,
  getOwnerToken,
  getRemoteToken,
  getSessionToken,
  isLocalEmbeddedAndroidMode,
  isLocalEmbeddedRuntimeReady,
  notifyDashboardTokenInvalid,
  notifyOwnerLocked,
  notifyOwnerReauthRequired,
  notifyRemoteTokenInvalid,
  notifyUnauthorized,
  type AuthPolicyPayload,
  type AuthStatusPayload,
  type AuthUserAccount,
  type LanDashboardStatusPayload,
  type LanDashboardTokenInfo,
  type LocalOwnerStatusPayload,
} from './apiBase';
import {
  backendReliability,
  classifyApiFailure,
  computeBackoffDelayMs,
  createCorrelationId,
  createLifecycleAbortReason,
  createTimeoutAbortReason,
  CuyaraClassifiedError,
  isGeminiOrAiEndpoint,
  isIdempotentRequest,
  isLifecycleAbortError,
  isTimeoutAbortError,
  normalizeAbortReason,
  StaleBotContextError,
} from './backendReliability';
import type { GroupDirectoryEntry } from './groupIdentity';
import type {
  AfkSettings,
  AiAssistMode,
  AiProviderId,
  AiProviderPublicSettings,
  AiProviderTestResult,
  AiWorkflowDraftPreview,
  AnalyticsSnapshot,
  AutomationSnapshot,
  AutomationWorkflow,
  AutoReadStoryConfig,
  AutoReplyMatchMode,
  AutoReplyScope,
  BackupRecord,
  BankAccountEntry,
  BotInstanceSummary,
  BotRuntimeInfo,
  BroadcastJob,
  BusinessHoursSettings,
  CashEntry,
  CashEntryType,
  ConfigDiagnosticsInfo,
  ConfigMigrationApplySummary,
  ConfigMigrationExportResult,
  ConfigMigrationPreviewReport,
  ConfigProfile,
  ContactMonitorEntry,
  DeviceHealthSettings,
  DeviceHealthSnapshot,
  DynamicQrisProvider,
  DynamicQrisTransaction,
  EncryptedBackupEnvelope,
  EwalletAccountEntry,
  ForwardingSnapshot,
  ForwardTargetEndpoint,
  ForwardTargetMode,
  GeminiReplyLanguage,
  GeminiReplyTone,
  GeminiSmartAutoReplySettings,
  GeminiSmartAutoReplySnapshot,
  AuditActionSource,
  AuditExecutionStatus,
  ConfigAuditEntry,
  ConfigRollbackPreview,
  GroupAutoReactRule,
  GroupAutoReplyRule,
  GroupFeatureSuiteConfig,
  GroupManagementCenterSnapshot,
  GroupProtectionSettings,
  GroupVisualActionType,
  GroupVisualConditionOperator,
  GroupVisualTriggerType,
  GroupVisualWorkflow,
  GroupWarningEntry,
  GroupWarningRecord,
  ImageHostingProviderId,
  ImageHostingPublicSettings,
  InteractiveReminderItem,
  InteractiveReminderKind,
  InteractiveReminderRepeat,
  KeywordAlertRule,
  KeywordAutoReplyRule,
  LanPairingChallengeInfo,
  LanPermissionScope,
  LanRemoteAuditEntry,
  MessageTemplateItem,
  MigrationConflictStrategy,
  MigrationSectionId,
  MultiBotSnapshot,
  NewsletterAutoFollowSnapshot,
  OpsToolkitSnapshot,
  PaymentSettingsPublic,
  PdfGenerationRecord,
  PersonalReminderChannel,
  PersonalReminderItem,
  PersonalReminderRepeat,
  PersonalReminderTodoSnapshot,
  PersonalTodoItem,
  PersonalTodoPriority,
  PersonalVaultItem,
  PersonalVaultItemType,
  PersonalVaultSnapshot,
  PluginConfigBackupSnapshot,
  PluginRegistrySnapshot,
  PluginStoreSnapshot,
  PriorityContactEntry,
  PrivateForwarderSnapshot,
  PrivateForwardMediaFilter,
  QrGenerationRecord,
  RemoteAuditEntry,
  RemoteControlStatusSnapshot,
  RemotePairingChallengeInfo,
  RemotePermissionScope,
  RemoteTransportMode,
  RemoteTunnelStatusInfo,
  SecurityAuditLog,
  SmartResponderSnapshot,
  ServerPluginSnapshot,
  ServerScheduledTask,
  StickerAudioAspectRatio,
  StickerAudioMode,
  StickerAudioQuality,
  StickerAudioRecord,
  StoreOrderStatus,
  StorePaymentStatus,
  StoreProductStatus,
  StoreProductVariant,
  StoreProfile,
  StoreSnapshot,
  SystemMonitorSnapshot,
  SystemOpsSummarySnapshot,
  SystemReliabilityReport,
  CoreTelemetrySnapshot,
  TelemetryEventSource,
  TelemetryEventSeverity,
  RuntimeIntelligenceSnapshot,
  RuntimeIntelligenceDiagnosticReport,
  RuntimeIntelligenceRecoveryResult,
  RuntimeRecoveryAction,
  CoreErrorCategory,
  IncidentOverviewSnapshot,
  JobTraceFinalStatus,
  JobTraceQuerySnapshot,
  JobTraceRecord,
  ModerationIntelPolicy,
  ModerationRiskLevel,
  ModerationRiskSignal,
  MultiAccountAutomationSnapshot,
  TrustedRemoteDeviceInfo,
  WebhookDeliveryLog,
  WebhookEndpoint,
  WhatsAppPrivacySettings,
  WhatsAppPrivacyStatusSnapshot,
  WorkflowDryRunResult,
} from './autoReadStoryTypes';
import type {
  ArchiveKind,
  AssignmentItem,
  FinanceEntryType,
  FocusConfig,
  FocusPhase,
  SmartNote,
  StudentCourse,
  StudentWorkspaceClientSnapshot,
  StudyGoals,
  StudyScheduleBlock,
  StudyTask,
} from './studentTypes';
import type {
  AngleMode,
  CitationInput,
  GpaCourseEntry,
  GpaGradeScaleEntry,
} from './studentTools';
import type {
  BackupRestoreReport,
  BusinessAiQueryResponse,
  BusinessCampaign,
  BusinessCenterSnapshot,
  BusinessCustomer,
  BusinessExpense,
  BusinessOrder,
  BusinessOrderChannel,
  BusinessOrderWorkflowStatus,
  BusinessPaymentMethod,
  BusinessPaymentStatus,
  BusinessProduct,
  BusinessPromotion,
  BusinessReseller,
  BusinessRole,
  BusinessStaffMember,
  BusinessStore,
  BusinessStoreSettings,
  BusinessSupplier,
  BusinessTransaction,
  CartLineInput,
  CartCalculationResult,
  CashierShift,
  CustomerSegment,
  ExpenseCategory,
  FinancialReportSnapshot,
  InvoiceRenderPayload,
  OfflinePosSyncItem,
  OfflinePosSyncOutcome,
  PrintJobKind,
  PrintJobRecord,
  PrinterConnectionType,
  PrinterPaperSize,
  PrinterProfile,
  PrinterTemplateConfig,
  ProductCategory,
  PromotionType,
  ResellerTier,
  SplitPaymentLine,
  StockMovementRecord,
  WholesaleTierRule,
} from './businessTypes';

let currentActiveBotId = 'default';
let currentBotContextEpoch = 1;
let activeBusinessRole: BusinessRole = 'OWNER';

export interface ApiJsonRequestOptions extends RequestInit {
  timeoutMs?: number;
  maxAttempts?: number;
  idempotent?: boolean;
}

interface InFlightControlGetEntry<T> {
  dedupeKey: string;
  scopedToBot: boolean;
  requestBotId: string;
  controller: AbortController;
  promise: Promise<T>;
  waiters: number;
  settled: boolean;
  cleanup: () => void;
}

const inFlightControlGets = new Map<string, InFlightControlGetEntry<unknown>>();

export function setActiveBusinessRole(role: BusinessRole): void {
  activeBusinessRole = role;
}

export function getActiveBusinessRole(): BusinessRole {
  return activeBusinessRole;
}

function isAuxiliaryTelemetryEndpoint(pathOnly: string): boolean {
  return (
    pathOnly === '/api/bot/plugins/registry' ||
    pathOnly === '/api/bot/monitor' ||
    pathOnly === '/api/bot/analytics'
  );
}

function resolveRequestTimeoutMs(url: string, explicitTimeoutMs?: number): number {
  if (typeof explicitTimeoutMs === 'number' && Number.isFinite(explicitTimeoutMs) && explicitTimeoutMs > 0) {
    return explicitTimeoutMs;
  }
  const pathOnly = url.split('?')[0] ?? url;
  if (
    pathOnly === '/api/bot/pairing-code' ||
    /^\/api\/bots\/[^/]+\/pairing-code$/.test(pathOnly)
  ) {
    return 60_000;
  }
  if (
    isGeminiOrAiEndpoint(url) ||
    url.startsWith('/api/business/ai/') ||
    url.startsWith('/api/business/campaigns/') ||
    url.startsWith('/api/bot/pdf/') ||
    url.startsWith('/api/bot/media/sticker-audio') ||
    url.startsWith('/api/bot/backups/') ||
    url.startsWith('/api/bot/migration/')
  ) {
    return 45_000;
  }
  if (isAuxiliaryTelemetryEndpoint(pathOnly)) {
    return 10_000;
  }
  return 15_000;
}

function resolveMaxAttempts(url: string, allowRetry: boolean, explicitMaxAttempts?: number): number {
  if (typeof explicitMaxAttempts === 'number' && Number.isFinite(explicitMaxAttempts) && explicitMaxAttempts >= 1) {
    return Math.floor(explicitMaxAttempts);
  }
  if (!allowRetry) return 1;
  const pathOnly = url.split('?')[0] ?? url;
  if (isAuxiliaryTelemetryEndpoint(pathOnly)) {
    return 2;
  }
  return 3;
}

function isBotScopedPath(url: string): boolean {
  return url.startsWith('/api/bot/') || url === '/api/bot';
}

function hasCustomHeaders(headers?: HeadersInit): boolean {
  if (!headers) return false;
  if (headers instanceof Headers) {
    let count = 0;
    headers.forEach(() => {
      count += 1;
    });
    return count > 0;
  }
  if (Array.isArray(headers)) return headers.length > 0;
  return Object.keys(headers).length > 0;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw normalizeAbortReason(signal.reason, 'Permintaan dibatalkan sebelum retry.');
  }
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(normalizeAbortReason(signal?.reason, 'Permintaan dibatalkan saat menunggu retry.'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function awaitSharedControlGet<T>(
  entry: InFlightControlGetEntry<T>,
  externalSignal?: AbortSignal
): Promise<T> {
  if (externalSignal?.aborted) {
    throw normalizeAbortReason(externalSignal.reason, 'Permintaan dibatalkan oleh pemanggil.');
  }
  entry.waiters += 1;
  if (!externalSignal) {
    try {
      return await entry.promise;
    } finally {
      entry.waiters = Math.max(0, entry.waiters - 1);
      entry.cleanup();
    }
  }

  return await new Promise<T>((resolve, reject) => {
    let settled = false;
    const onExternalAbort = () => {
      if (settled) return;
      settled = true;
      externalSignal.removeEventListener('abort', onExternalAbort);
      entry.waiters = Math.max(0, entry.waiters - 1);
      const abortErr = normalizeAbortReason(
        externalSignal.reason,
        'Permintaan dibatalkan karena perubahan lifecycle.'
      );
      if (entry.waiters <= 0 && !entry.controller.signal.aborted) {
        entry.controller.abort(abortErr);
      }
      entry.cleanup();
      reject(abortErr);
    };
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    entry.promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        externalSignal.removeEventListener('abort', onExternalAbort);
        entry.waiters = Math.max(0, entry.waiters - 1);
        entry.cleanup();
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        externalSignal.removeEventListener('abort', onExternalAbort);
        entry.waiters = Math.max(0, entry.waiters - 1);
        entry.cleanup();
        reject(err);
      }
    );
  });
}

async function executeControlApiRequest<T>(params: {
  url: string;
  fetchInit: RequestInit;
  allowAuth401: boolean;
  requestBotId: string;
  requestEpoch: number;
  scopedToBot: boolean;
  requestRole: BusinessRole;
  timeoutMs: number;
  maxAttempts: number;
  allowRetry: boolean;
  lifecycleSignal?: AbortSignal;
}): Promise<T> {
  const {
    url,
    fetchInit,
    allowAuth401,
    requestBotId,
    requestEpoch,
    scopedToBot,
    requestRole,
    timeoutMs,
    maxAttempts,
    allowRetry,
    lifecycleSignal,
  } = params;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (lifecycleSignal?.aborted) {
      throw normalizeAbortReason(lifecycleSignal.reason, 'Permintaan dibatalkan oleh pemanggil.');
    }
    if (scopedToBot && requestEpoch !== currentBotContextEpoch) {
      throw new StaleBotContextError(requestBotId, currentActiveBotId);
    }
    const correlationId = createCorrelationId('ctrl');
    const attemptController = new AbortController();
    let timedOut = false;

    const onLifecycleAbort = () => {
      const reason = normalizeAbortReason(
        lifecycleSignal?.reason,
        'Permintaan dibatalkan karena perubahan lifecycle.'
      );
      attemptController.abort(reason);
    };
    if (lifecycleSignal) {
      if (lifecycleSignal.aborted) {
        throw normalizeAbortReason(
          lifecycleSignal.reason,
          'Permintaan dibatalkan karena perubahan lifecycle.'
        );
      }
      lifecycleSignal.addEventListener('abort', onLifecycleAbort, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      attemptController.abort(createTimeoutAbortReason(url, timeoutMs));
    }, timeoutMs);

    try {
      const res = await fetch(getApiUrl(url), {
        ...fetchInit,
        credentials: fetchInit.credentials ?? 'include',
        signal: attemptController.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-bot-id': requestBotId,
          'x-business-role': requestRole,
          'x-cuyara-request-id': correlationId,
          ...getAuthHeaders(),
          ...(fetchInit.headers ?? {}),
        },
      });
      const text = await res.text();
      let data: unknown = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { error: text };
      }

      if (scopedToBot && requestEpoch !== currentBotContextEpoch) {
        throw new StaleBotContextError(requestBotId, currentActiveBotId);
      }

      if (!res.ok) {
        const errObj =
          data && typeof data === 'object'
            ? (data as { error?: unknown; code?: unknown; errorDomain?: unknown })
            : null;
        const errCode = typeof errObj?.code === 'string' ? errObj.code : '';
        const errDomainHint = typeof errObj?.errorDomain === 'string' ? errObj.errorDomain : '';
        const errMsg = typeof errObj?.error === 'string' ? errObj.error : `HTTP ${res.status}`;

        const classified = classifyApiFailure({
          endpoint: url,
          httpStatus: res.status,
          code: errCode,
          errorDomain: errDomainHint,
          message: errMsg,
          localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
          correlationId,
        });

        if (res.status === 401 && !allowAuth401 && classified.domain === 'AUTH') {
          if (errCode === 'OWNER_LOCKED') {
            notifyOwnerLocked();
          } else if (errCode === 'DASHBOARD_TOKEN_REQUIRED') {
            notifyDashboardTokenInvalid(errMsg);
          } else if (errCode === 'REMOTE_TOKEN_REQUIRED' || errCode === 'REMOTE_TOKEN_INVALID') {
            notifyRemoteTokenInvalid(errMsg);
          } else {
            notifyUnauthorized();
          }
        } else if (res.status === 403 && errCode === 'OWNER_REAUTH_REQUIRED') {
          notifyOwnerReauthRequired(errMsg);
        } else if (res.status === 403 && errCode === 'REMOTE_DISABLED' && !allowAuth401) {
          notifyRemoteTokenInvalid(errMsg);
        }

        if (classified.domain === 'BACKEND' && classified.affectsBackendReachability) {
          backendReliability.markUnavailable({
            endpoint: url,
            category: classified.category,
            httpStatus: res.status,
            correlationId,
            message: classified.userMessage,
          });
        } else {
          backendReliability.recordNonFatalFailure({
            domain: classified.domain,
            category: classified.category,
            endpoint: url,
            httpStatus: res.status,
            correlationId,
            message: classified.userMessage,
          });
        }

        if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
          const delayMs = computeBackoffDelayMs(attempt, 300, 1800);
          await sleepWithAbort(delayMs, lifecycleSignal);
          continue;
        }

        throw new CuyaraClassifiedError({
          message: classified.userMessage,
          domain: classified.domain,
          category: classified.category,
          httpStatus: res.status,
          code: errCode || classified.category,
          correlationId,
          retryable: classified.retryable,
          endpoint: url,
        });
      }

      backendReliability.markReady();
      return data as T;
    } catch (err) {
      if (err instanceof StaleBotContextError || err instanceof CuyaraClassifiedError) {
        throw err;
      }
      if (scopedToBot && requestEpoch !== currentBotContextEpoch) {
        throw new StaleBotContextError(requestBotId, currentActiveBotId);
      }
      const abortedByCaller =
        !timedOut &&
        (Boolean(lifecycleSignal?.aborted) ||
          isLifecycleAbortError(attemptController.signal.reason) ||
          isLifecycleAbortError(err));
      if (abortedByCaller) {
        throw normalizeAbortReason(
          lifecycleSignal?.aborted ? lifecycleSignal.reason : err,
          'Permintaan dibatalkan karena perubahan lifecycle.'
        );
      }

      const effectiveTimeout = timedOut || isTimeoutAbortError(attemptController.signal.reason) || isTimeoutAbortError(err);
      const isNetworkErr = !effectiveTimeout && err instanceof TypeError;
      const errMessage = effectiveTimeout
        ? createTimeoutAbortReason(url, timeoutMs).message
        : err instanceof Error
          ? err.message
          : undefined;
      const classified = classifyApiFailure({
        endpoint: url,
        timedOut: effectiveTimeout,
        networkError: isNetworkErr,
        message: errMessage,
        localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
        correlationId,
      });

      if (classified.affectsBackendReachability) {
        backendReliability.markUnavailable({
          endpoint: url,
          category: classified.category,
          httpStatus: null,
          correlationId,
          message: classified.userMessage,
        });
      } else {
        backendReliability.recordNonFatalFailure({
          domain: classified.domain,
          category: classified.category,
          endpoint: url,
          httpStatus: null,
          correlationId,
          message: classified.userMessage,
        });
      }

      if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
        const delayMs = computeBackoffDelayMs(attempt, 300, 1800);
        await sleepWithAbort(delayMs, lifecycleSignal);
        continue;
      }

      throw new CuyaraClassifiedError({
        message: classified.userMessage,
        domain: classified.domain,
        category: classified.category,
        httpStatus: null,
        code: classified.category,
        correlationId,
        retryable: classified.retryable,
        endpoint: url,
      });
    } finally {
      clearTimeout(timer);
      lifecycleSignal?.removeEventListener('abort', onLifecycleAbort);
    }
  }

  throw new CuyaraClassifiedError({
    message: 'Permintaan gagal diproses.',
    domain: 'BACKEND',
    category: 'BACKEND_UNREACHABLE',
    endpoint: url,
  });
}

async function apiJson<T>(url: string, init?: ApiJsonRequestOptions, allowAuth401 = false): Promise<T> {
  const {
    timeoutMs: explicitTimeoutMs,
    maxAttempts: explicitMaxAttempts,
    idempotent: explicitIdempotent,
    signal: externalSignal,
    ...fetchInit
  } = init ?? {};

  if (externalSignal?.aborted) {
    throw normalizeAbortReason(externalSignal.reason, 'Permintaan dibatalkan sebelum dikirim.');
  }

  const isHealthCheck = url === '/api/health' || url.startsWith('/api/health?');
  const method = String(fetchInit.method ?? 'GET').toUpperCase();
  const allowRetry = isIdempotentRequest(method, url, explicitIdempotent);
  const requestBotId = currentActiveBotId;
  const requestEpoch = currentBotContextEpoch;
  const requestRole = activeBusinessRole;
  const scopedToBot = isBotScopedPath(url);

  if (!isHealthCheck) {
    const snap = backendReliability.getSnapshot();
    if (!snap.ready || (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady())) {
      const readyRes = await backendReliability.waitForReady({ timeoutMs: 8_000 });
      if (!readyRes.ok) {
        const msg = isLocalEmbeddedAndroidMode()
          ? getLocalEmbeddedUnavailableError().message
          : readyRes.errorMessage || 'Backend Node.js belum siap menerima permintaan.';
        throw new CuyaraClassifiedError({
          message: msg,
          domain: 'BACKEND',
          category: readyRes.errorCategory ?? 'BACKEND_STARTING',
          httpStatus: readyRes.httpStatus ?? null,
          retryable: true,
          endpoint: url,
        });
      }
      if (externalSignal?.aborted) {
        throw normalizeAbortReason(externalSignal.reason, 'Permintaan dibatalkan saat menunggu backend siap.');
      }
    }
  }

  const timeoutMs = resolveRequestTimeoutMs(url, explicitTimeoutMs);
  const maxAttempts = resolveMaxAttempts(url, allowRetry, explicitMaxAttempts);

  const canDeduplicateGet =
    method === 'GET' &&
    fetchInit.body === undefined &&
    !hasCustomHeaders(fetchInit.headers) &&
    !isHealthCheck;

  if (canDeduplicateGet) {
    const tokenKey = `${getSessionToken() ?? ''}|${getOwnerToken() ?? ''}|${getRemoteToken() ?? ''}|${getDashboardToken() ?? ''}`;
    const dedupeKey = `${requestBotId}::${requestEpoch}::${requestRole}::${tokenKey}::${timeoutMs}::${maxAttempts}::${allowAuth401 ? '1' : '0'}::${url}`;
    const existing = inFlightControlGets.get(dedupeKey) as InFlightControlGetEntry<T> | undefined;
    if (existing && !existing.settled && !existing.controller.signal.aborted) {
      return awaitSharedControlGet(existing, externalSignal ?? undefined);
    }

    const sharedController = new AbortController();
    const entry: InFlightControlGetEntry<T> = {
      dedupeKey,
      scopedToBot,
      requestBotId,
      controller: sharedController,
      promise: Promise.resolve(undefined as unknown as T),
      waiters: 0,
      settled: false,
      cleanup: () => {
        if (entry.settled || (entry.waiters <= 0 && entry.controller.signal.aborted)) {
          if (inFlightControlGets.get(dedupeKey) === entry) {
            inFlightControlGets.delete(dedupeKey);
          }
        }
      },
    };
    entry.promise = executeControlApiRequest<T>({
      url,
      fetchInit,
      allowAuth401,
      requestBotId,
      requestEpoch,
      scopedToBot,
      requestRole,
      timeoutMs,
      maxAttempts,
      allowRetry,
      lifecycleSignal: sharedController.signal,
    }).finally(() => {
      entry.settled = true;
      if (inFlightControlGets.get(dedupeKey) === entry) {
        inFlightControlGets.delete(dedupeKey);
      }
    });
    inFlightControlGets.set(dedupeKey, entry as InFlightControlGetEntry<unknown>);
    return awaitSharedControlGet(entry, externalSignal ?? undefined);
  }

  return executeControlApiRequest<T>({
    url,
    fetchInit,
    allowAuth401,
    requestBotId,
    requestEpoch,
    scopedToBot,
    requestRole,
    timeoutMs,
    maxAttempts,
    allowRetry,
    lifecycleSignal: externalSignal ?? undefined,
  });
}

export const controlApiClient = {
  // Plugins Registry & Developer Center
  getPluginRegistry: (options?: {
    signal?: AbortSignal;
    timeoutMs?: number;
    maxAttempts?: number;
  }) => apiJson<PluginRegistrySnapshot>('/api/bot/plugins/registry', options),
  reloadPluginRegistry: () =>
    apiJson<PluginRegistrySnapshot>('/api/bot/plugins/registry/reload', { method: 'POST' }),
  bulkTogglePlugins: (enabled: boolean) =>
    apiJson<PluginRegistrySnapshot>('/api/bot/plugins/registry/bulk', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  togglePlugin: (id: string, enabled: boolean) =>
    apiJson<PluginRegistrySnapshot>(`/api/bot/plugins/registry/${encodeURIComponent(id)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  approvePluginForOwner: (id: string, acceptUntrustedRisk: boolean) =>
    apiJson<PluginRegistrySnapshot>(`/api/bot/plugins/registry/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ acceptUntrustedRisk }),
    }),
  revokePluginApproval: (id: string) =>
    apiJson<PluginRegistrySnapshot>(`/api/bot/plugins/registry/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  updatePluginConfig: (id: string, config: Record<string, unknown>) =>
    apiJson<PluginRegistrySnapshot>(`/api/bot/plugins/registry/${encodeURIComponent(id)}/config`, {
      method: 'PUT',
      body: JSON.stringify({ config }),
    }),
  listPluginConfigBackups: (id: string) =>
    apiJson<{ backups: PluginConfigBackupSnapshot[] }>(
      `/api/bot/plugins/registry/${encodeURIComponent(id)}/backups`
    ),
  createPluginConfigBackup: (id: string, reason?: string) =>
    apiJson<{ backup: PluginConfigBackupSnapshot; snapshot: PluginRegistrySnapshot }>(
      `/api/bot/plugins/registry/${encodeURIComponent(id)}/backups`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),
  rollbackPluginConfig: (id: string, backupId: string) =>
    apiJson<PluginRegistrySnapshot>(
      `/api/bot/plugins/registry/${encodeURIComponent(id)}/rollback`,
      {
        method: 'POST',
        body: JSON.stringify({ backupId }),
      }
    ),
  getPluginReadme: (id: string) =>
    apiJson<{ id: string; readme: string }>(`/api/bot/plugins/registry/${encodeURIComponent(id)}/readme`),
  validateCustomPlugin: (payload: {
    id?: string;
    code: string;
    commands?: string[];
    allowLegacyCjs?: boolean;
  }) =>
    apiJson<{
      valid: boolean;
      format: 'ESM' | 'CJS_LEGACY' | 'UNKNOWN';
      errors: string[];
      warnings: string[];
    }>('/api/bot/plugins/custom/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCustomPluginSource: (id: string) =>
    apiJson<{
      id: string;
      name: string;
      version: string;
      description: string;
      commands: string[];
      code: string;
      configJson: string;
      format: 'ESM' | 'CJS_LEGACY' | 'UNKNOWN';
    }>(`/api/bot/plugins/custom/${encodeURIComponent(id)}/source`),
  installCustomPlugin: (payload: {
    id: string;
    name: string;
    version?: string;
    description?: string;
    commands?: string[];
    code: string;
    config?: Record<string, unknown>;
    permissions?: string[];
    acceptUntrustedRisk?: boolean;
  }) =>
    apiJson<PluginRegistrySnapshot>('/api/bot/plugins/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeCustomPlugin: (id: string) =>
    apiJson<PluginRegistrySnapshot>(`/api/bot/plugins/custom/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getPluginGuideDoc: () => apiJson<{ content: string }>('/api/bot/docs/plugin-guide'),

  // Sticker Audio Maker (Combined MP4 Video + Playable Audio)
  listStickerAudioRecords: () => apiJson<StickerAudioRecord[]>('/api/bot/media/sticker-audio'),
  composeStickerAudio: (payload: {
    visualBase64: string;
    visualMimeType?: string;
    visualFileName?: string;
    audioBase64?: string;
    audioMimeType?: string;
    audioFileName?: string;
    audioUrl?: string;
    audioMode?: StickerAudioMode;
    aspectRatio?: StickerAudioAspectRatio;
    durationSeconds?: number;
    quality?: StickerAudioQuality;
    title?: string;
    sendToJid?: string;
  }) =>
    apiJson<{ record: StickerAudioRecord; sentToWhatsApp: boolean; deliveryNote?: string }>(
      '/api/bot/media/sticker-audio',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  sendStickerAudioToWhatsApp: (id: string, targetJid: string) =>
    apiJson<{ sent: boolean; targetJid: string; note: string }>(
      `/api/bot/media/sticker-audio/${encodeURIComponent(id)}/send`,
      {
        method: 'POST',
        body: JSON.stringify({ targetJid }),
      }
    ),

  // Enhanced Scheduler
  getLegacyPluginsSnapshot: () => apiJson<ServerPluginSnapshot>('/api/bot/plugins'),
  upsertScheduledTask: (
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & {
      id?: string;
      mediaBase64?: string;
    }
  ) =>
    apiJson<ServerPluginSnapshot>('/api/bot/plugins/scheduler', {
      method: 'POST',
      body: JSON.stringify(task),
    }),
  pauseScheduledTask: (id: string, paused: boolean) =>
    apiJson<ServerPluginSnapshot>(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
      body: JSON.stringify({ paused }),
    }),
  sendScheduledTaskNow: (id: string) =>
    apiJson<ServerPluginSnapshot>(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}/send-now`, {
      method: 'POST',
    }),
  deleteScheduledTask: (id: string) =>
    apiJson<ServerPluginSnapshot>(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Priority Directory & Forwarding Router
  listPriorityContacts: () => apiJson<PriorityContactEntry[]>('/api/bot/priority'),
  upsertPriorityContact: (entry: Partial<PriorityContactEntry> & { phoneNumber: string }) =>
    apiJson<PriorityContactEntry[]>('/api/bot/priority', {
      method: 'PUT',
      body: JSON.stringify(entry),
    }),
  removePriorityContact: (phoneNumber: string) =>
    apiJson<PriorityContactEntry[]>(`/api/bot/priority/${encodeURIComponent(phoneNumber)}`, {
      method: 'DELETE',
    }),
  getForwardingSnapshot: () => apiJson<ForwardingSnapshot>('/api/bot/forwarding'),
  setDefaultForwardTarget: (mode: ForwardTargetMode, targetJid?: string) =>
    apiJson<ForwardingSnapshot>('/api/bot/forwarding/default', {
      method: 'PUT',
      body: JSON.stringify({ mode, targetJid }),
    }),
  upsertForwardingRule: (rule: {
    id?: string;
    scope: 'PLUGIN' | 'CONTACT' | 'CATEGORY';
    key: string;
    mode: ForwardTargetMode;
    targetJid: string;
    extraTargets?: ForwardTargetEndpoint[];
    enabled?: boolean;
  }) =>
    apiJson<ForwardingSnapshot>('/api/bot/forwarding/rules', {
      method: 'POST',
      body: JSON.stringify(rule),
    }),
  deleteForwardingRule: (id: string) =>
    apiJson<ForwardingSnapshot>(`/api/bot/forwarding/rules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Private Chat Forwarder
  getPrivateForwarder: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<PrivateForwarderSnapshot>('/api/bot/private-forwarder', requestInit),
  updatePrivateForwarder: (input: {
    enabled?: boolean;
    mediaFilter?: Partial<PrivateForwardMediaFilter>;
    excludedDigits?: string[];
  }) =>
    apiJson<PrivateForwarderSnapshot>('/api/bot/private-forwarder', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  upsertPrivateForwardDestination: (input: {
    id?: string;
    label?: string;
    mode: ForwardTargetMode;
    targetJid?: string;
    enabled?: boolean;
  }) =>
    apiJson<PrivateForwarderSnapshot>('/api/bot/private-forwarder/destinations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deletePrivateForwardDestination: (id: string) =>
    apiJson<PrivateForwarderSnapshot>(
      `/api/bot/private-forwarder/destinations/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  testPrivateForwardDestination: (id: string) =>
    apiJson<{ ok: boolean; targetJid: string; sentId: string | null; testedAtMs: number }>(
      `/api/bot/private-forwarder/destinations/${encodeURIComponent(id)}/test`,
      { method: 'POST' }
    ),
  clearPrivateForwardLogs: () =>
    apiJson<PrivateForwarderSnapshot>('/api/bot/private-forwarder/logs', {
      method: 'DELETE',
    }),

  // Automation Studio
  getWorkflowsSnapshot: () => apiJson<AutomationSnapshot>('/api/bot/workflows'),
  saveWorkflow: (
    wf: Omit<
      AutomationWorkflow,
      'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
    > & { id?: string }
  ) =>
    apiJson<AutomationSnapshot>('/api/bot/workflows', {
      method: 'POST',
      body: JSON.stringify(wf),
    }),
  duplicateWorkflow: (id: string) =>
    apiJson<AutomationSnapshot>(`/api/bot/workflows/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    }),
  deleteWorkflow: (id: string) =>
    apiJson<AutomationSnapshot>(`/api/bot/workflows/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  testWorkflowDryRun: (
    id: string,
    sampleCtx?: { senderDigits?: string; senderName?: string; messageText?: string; isPriority?: boolean }
  ) =>
    apiJson<{ matched: boolean; branchTaken?: string; actionPreviews: string[] }>(
      `/api/bot/workflows/${encodeURIComponent(id)}/test`,
      {
        method: 'POST',
        body: JSON.stringify(sampleCtx ?? {}),
      }
    ),
  exportWorkflows: () =>
    apiJson<{ schemaVersion: number; exportedAtMs: number; workflows: AutomationWorkflow[] }>(
      '/api/bot/workflows/export'
    ),
  importWorkflows: (payload: unknown, mode: 'MERGE' | 'REPLACE' = 'MERGE') =>
    apiJson<{ importedCount: number; snapshot: AutomationSnapshot }>('/api/bot/workflows/import', {
      method: 'POST',
      body: JSON.stringify({ payload, mode }),
    }),

  // QR & PDF Maker
  listQrRecords: () => apiJson<QrGenerationRecord[]>('/api/bot/qr'),
  getQrHostingSettings: () => apiJson<ImageHostingPublicSettings>('/api/bot/qr/hosting-settings'),
  updateQrHostingSettings: (input: {
    provider?: ImageHostingProviderId;
    uploadUrl?: string;
    fieldName?: string;
    authHeaderName?: string;
    apiKey?: string;
    timeoutMs?: number;
    maxRetries?: number;
    maxFileSizeBytes?: number;
    dedupTtlMs?: number;
  }) =>
    apiJson<ImageHostingPublicSettings>('/api/bot/qr/hosting-settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  clearQrHostingCache: () =>
    apiJson<{ cleared: number; settings: ImageHostingPublicSettings }>('/api/bot/qr/hosting-cache/clear', {
      method: 'POST',
    }),
  deleteQrHostingKey: () =>
    apiJson<ImageHostingPublicSettings>('/api/bot/qr/hosting-settings/key', {
      method: 'DELETE',
    }),
  generateQrFromText: (input: {
    content: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    logoBase64?: string;
  }) =>
    apiJson<QrGenerationRecord>('/api/bot/qr/generate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  generateQrForMedia: (input: {
    fileName: string;
    mimeType: string;
    mediaBase64: string;
    publicBaseUrl?: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    forceReupload?: boolean;
  }) =>
    apiJson<{
      record: QrGenerationRecord;
      mediaUrl: string;
      inspection?: {
        detectedFormat: string;
        detectedMimeType: string;
        sizeBytes: number;
        sizeLabel: string;
        declaredMimeMismatch: boolean;
      };
    }>('/api/bot/qr/media', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  listPdfRecords: () => apiJson<PdfGenerationRecord[]>('/api/bot/pdf'),
  generatePdfFromImages: (input: {
    title?: string;
    images: Array<{ fileName?: string; mimeType?: string; dataBase64?: string }>;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }) =>
    apiJson<PdfGenerationRecord>('/api/bot/pdf/generate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  generatePdfFromDocument: (input: {
    fileName: string;
    mimeType?: string;
    dataBase64: string;
    title?: string;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }) =>
    apiJson<PdfGenerationRecord>('/api/bot/pdf/document', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Alerts, Contact Monitor & Group Protection
  listAlerts: () => apiJson<KeywordAlertRule[]>('/api/bot/alerts'),
  upsertAlert: (input: {
    id?: string;
    keyword: string;
    caseSensitive?: boolean;
    targetScope?: 'ALL' | 'PERSONAL' | 'GROUP';
    enabled?: boolean;
  }) =>
    apiJson<KeywordAlertRule[]>('/api/bot/alerts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteAlert: (id: string) =>
    apiJson<KeywordAlertRule[]>(`/api/bot/alerts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listMonitors: () => apiJson<ContactMonitorEntry[]>('/api/bot/monitors'),
  upsertMonitor: (input: {
    phoneNumber: string;
    label?: string;
    trackPresence?: boolean;
    trackProfile?: boolean;
    enabled?: boolean;
  }) =>
    apiJson<ContactMonitorEntry[]>('/api/bot/monitors', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteMonitor: (phoneNumber: string) =>
    apiJson<ContactMonitorEntry[]>(`/api/bot/monitors/${encodeURIComponent(phoneNumber)}`, {
      method: 'DELETE',
    }),

  listJoinedGroups: () => apiJson<GroupDirectoryEntry[]>('/api/bot/groups'),
  getGroupSettings: () => apiJson<GroupProtectionSettings>('/api/bot/group-settings'),
  updateGroupSettings: (patch: Partial<GroupProtectionSettings>) =>
    apiJson<GroupProtectionSettings>('/api/bot/group-settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  listGroupWarnings: (groupJid?: string) =>
    apiJson<GroupWarningRecord[]>(
      groupJid
        ? `/api/bot/group-warnings?groupJid=${encodeURIComponent(groupJid)}`
        : '/api/bot/group-warnings'
    ),
  resetGroupWarning: (groupJid: string, participantJid?: string) =>
    apiJson<{ cleared: number }>('/api/bot/group-warnings/reset', {
      method: 'POST',
      body: JSON.stringify({ groupJid, participantJid }),
    }),
  setGroupAnnouncement: (groupJid: string, mode: 'open' | 'close') =>
    apiJson<{ ok: boolean; groupJid: string; mode: 'open' | 'close' }>(
      '/api/bot/group-announcement',
      {
        method: 'POST',
        body: JSON.stringify({ groupJid, mode }),
      }
    ),

  // Smart Auto-Reply, AFK & Jam Operasional
  getSmartResponder: () => apiJson<SmartResponderSnapshot>('/api/bot/smart-responder'),
  upsertSmartReplyRule: (input: {
    id?: string;
    name: string;
    enabled?: boolean;
    keywords: string[];
    matchMode?: AutoReplyMatchMode;
    scope?: AutoReplyScope;
    replyText: string;
    cooldownSec?: number;
  }) =>
    apiJson<KeywordAutoReplyRule>('/api/bot/smart-responder/rules', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteSmartReplyRule: (id: string) =>
    apiJson<{ deleted: boolean }>(
      `/api/bot/smart-responder/rules/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  updateAfkSettings: (patch: Partial<AfkSettings>) =>
    apiJson<AfkSettings>('/api/bot/smart-responder/afk', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  updateBusinessHours: (patch: Partial<BusinessHoursSettings>) =>
    apiJson<BusinessHoursSettings>('/api/bot/smart-responder/business-hours', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // OpsToolkit (Kas/Order, Kesehatan HP, Reminder Interaktif)
  getOpsToolkit: () => apiJson<OpsToolkitSnapshot>('/api/bot/ops'),
  addCashEntry: (input: {
    type: CashEntryType;
    amount: number;
    category?: string;
    note?: string;
  }) =>
    apiJson<CashEntry>('/api/bot/ops/cash', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteCashEntry: (id: string) =>
    apiJson<{ deleted: boolean }>(`/api/bot/ops/cash/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  downloadCashCsv: async (): Promise<string> => {
    const res = await fetch(getApiUrl('/api/bot/ops/cash/export.csv'), {
      credentials: 'include',
      headers: {
        ...getAuthHeaders(),
        'x-bot-id': currentActiveBotId,
      },
    });
    if (!res.ok) throw new Error('Gagal mengunduh CSV kas.');
    return res.text();
  },
  updateDeviceHealthSettings: (patch: Partial<DeviceHealthSettings>) =>
    apiJson<DeviceHealthSettings>('/api/bot/ops/device-health/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  reportDeviceHealth: (input: {
    batteryPercent: number;
    isCharging: boolean;
    temperatureC: number;
    thermalStatus?: string;
    thermalStatusCode?: number;
    source?: 'ANDROID' | 'MANUAL_TEST';
  }) =>
    apiJson<{
      snapshot: DeviceHealthSnapshot;
      alerts: string[];
      sentToOwner: boolean;
      powerThermal?: import('./autoReadStoryTypes').RuntimePowerThermalSnapshot;
    }>(
      '/api/bot/ops/device-health/report',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  upsertReminder: (input: {
    id?: string;
    title: string;
    kind: InteractiveReminderKind;
    targetJid: string;
    messageText: string;
    scheduleDate: string;
    scheduleTime: string;
    repeat: InteractiveReminderRepeat;
    timezoneOffsetMinutes?: number;
    confirmKeywords?: string[];
    enabled?: boolean;
  }) =>
    apiJson<InteractiveReminderItem>('/api/bot/ops/reminders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteReminder: (id: string) =>
    apiJson<{ deleted: boolean }>(`/api/bot/ops/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  clearReminderConfirmations: (id: string) =>
    apiJson<{ cleared: boolean }>(`/api/bot/ops/reminders/${encodeURIComponent(id)}/clear`, {
      method: 'POST',
    }),

  // Smart Auto-Reply AI (Gemini API)
  getGeminiAutoReply: () => apiJson<GeminiSmartAutoReplySnapshot>('/api/bot/gemini-auto-reply'),
  updateGeminiAutoReply: (patch: Partial<GeminiSmartAutoReplySettings>) =>
    apiJson<GeminiSmartAutoReplySnapshot>('/api/bot/gemini-auto-reply', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  testGeminiAutoReply: (input: {
    messageText: string;
    senderName?: string;
    isGroup?: boolean;
    tone?: GeminiReplyTone;
    customPersona?: string;
    businessContext?: string;
    maxReplySentences?: number;
    language?: GeminiReplyLanguage;
    includeSenderName?: boolean;
  }) =>
    apiJson<{ replyText: string; tone: GeminiReplyTone; model: string; latencyMs?: number }>(
      '/api/bot/gemini-auto-reply/test',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  clearGeminiAutoReplyContext: (remoteJid?: string) =>
    apiJson<{ clearedChats: number }>('/api/bot/gemini-auto-reply/clear-context', {
      method: 'POST',
      body: JSON.stringify({ remoteJid }),
    }),

  // Webhooks, Profiles, Templates & Broadcast
  getWebhooksSnapshot: () =>
    apiJson<{ endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] }>('/api/bot/webhooks'),
  upsertWebhook: (input: {
    id?: string;
    name: string;
    url: string;
    secretHeader?: string;
    events?: string[];
    enabled?: boolean;
  }) =>
    apiJson<{ endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] }>('/api/bot/webhooks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteWebhook: (id: string) =>
    apiJson<{ endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] }>(
      `/api/bot/webhooks/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  testWebhook: (id: string) =>
    apiJson<WebhookDeliveryLog[]>(`/api/bot/webhooks/${encodeURIComponent(id)}/test`, {
      method: 'POST',
    }),

  listProfiles: () => apiJson<ConfigProfile[]>('/api/bot/profiles'),
  saveProfile: (name: string, description?: string) =>
    apiJson<ConfigProfile[]>('/api/bot/profiles', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  applyProfile: (id: string) =>
    apiJson<AutoReadStoryConfig>(`/api/bot/profiles/${encodeURIComponent(id)}/apply`, {
      method: 'POST',
    }),
  deleteProfile: (id: string) =>
    apiJson<ConfigProfile[]>(`/api/bot/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  listTemplates: () => apiJson<MessageTemplateItem[]>('/api/bot/templates'),
  upsertTemplate: (input: { id?: string; name: string; category?: string; content: string }) =>
    apiJson<MessageTemplateItem[]>('/api/bot/templates', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteTemplate: (id: string) =>
    apiJson<MessageTemplateItem[]>(`/api/bot/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listBroadcasts: () => apiJson<BroadcastJob[]>('/api/bot/broadcasts'),
  runBroadcast: (input: {
    title?: string;
    targets: string[];
    messageText: string;
    delayMs?: number;
    minDelayMs?: number;
    maxDelayMs?: number;
  }) =>
    apiJson<BroadcastJob>('/api/bot/broadcasts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Security, Backups, Analytics, System Monitor & Optional AI
  getSecurityLogs: () => apiJson<SecurityAuditLog[]>('/api/bot/security'),
  listBackups: () => apiJson<BackupRecord[]>('/api/bot/backups'),
  createBackup: () => apiJson<BackupRecord>('/api/bot/backups', { method: 'POST' }),
  restoreBackup: (bundle: Record<string, unknown>) =>
    apiJson<{ restoredSections: string[] }>('/api/bot/backups/restore', {
      method: 'POST',
      body: JSON.stringify(bundle),
    }),
  exportEncryptedBackup: (passphrase: string) =>
    apiJson<{ fileName: string; envelope: EncryptedBackupEnvelope }>(
      '/api/bot/backups/encrypted-export',
      {
        method: 'POST',
        body: JSON.stringify({ passphrase }),
      }
    ),
  restoreEncryptedBackup: (envelope: unknown, passphrase: string) =>
    apiJson<{ restoredSections: string[] }>('/api/bot/backups/encrypted-restore', {
      method: 'POST',
      body: JSON.stringify({ envelope, passphrase }),
    }),
  exportConfigMigration: (passphrase: string, includeSections?: MigrationSectionId[]) =>
    apiJson<ConfigMigrationExportResult>('/api/bot/migration/export', {
      method: 'POST',
      body: JSON.stringify({
        passphrase,
        ...(includeSections && includeSections.length > 0 ? { includeSections } : {}),
      }),
    }),
  previewConfigMigration: (envelopeOrPayload: unknown, passphrase?: string) =>
    apiJson<ConfigMigrationPreviewReport>('/api/bot/migration/preview', {
      method: 'POST',
      body: JSON.stringify({
        envelope: envelopeOrPayload,
        ...(passphrase ? { passphrase } : {}),
      }),
    }),
  importConfigMigration: (params: {
    envelopeOrPayload: unknown;
    passphrase?: string;
    conflictStrategy: MigrationConflictStrategy;
    selectedSections?: MigrationSectionId[];
  }) =>
    apiJson<ConfigMigrationApplySummary>('/api/bot/migration/import', {
      method: 'POST',
      body: JSON.stringify({
        envelope: params.envelopeOrPayload,
        ...(params.passphrase ? { passphrase: params.passphrase } : {}),
        conflictStrategy: params.conflictStrategy,
        ...(params.selectedSections && params.selectedSections.length > 0
          ? { selectedSections: params.selectedSections }
          : {}),
      }),
    }),
  getAnalytics: (options?: { signal?: AbortSignal; timeoutMs?: number; maxAttempts?: number }) =>
    apiJson<AnalyticsSnapshot>('/api/bot/analytics', options),
  getSystemMonitor: (options?: { signal?: AbortSignal; timeoutMs?: number; maxAttempts?: number }) =>
    apiJson<SystemMonitorSnapshot>('/api/bot/monitor', options),
  getRuntimeIntelligence: () => apiJson<RuntimeIntelligenceSnapshot>('/api/system/intelligence'),
  getRuntimeDiagnosticReport: () =>
    apiJson<RuntimeIntelligenceDiagnosticReport>('/api/system/intelligence/report'),
  recoverRuntimeIntelligence: (input: {
    action?: RuntimeRecoveryAction;
    botId?: string;
    forceOverride?: boolean;
    reason?: string;
  }) =>
    apiJson<RuntimeIntelligenceRecoveryResult>('/api/system/intelligence/recover', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  overrideRuntimeCrashLoop: (note?: string, botId?: string) =>
    apiJson<{ ok: boolean; snapshot: RuntimeIntelligenceSnapshot }>(
      '/api/system/intelligence/crash-loop/override',
      {
        method: 'POST',
        body: JSON.stringify({ note, botId }),
      }
    ),
  getSystemTelemetry: (filter?: {
    source?: TelemetryEventSource | 'ALL';
    severity?: TelemetryEventSeverity | 'ALL';
    botId?: string;
    correlationId?: string;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.source && filter.source !== 'ALL') params.set('source', filter.source);
    if (filter?.severity && filter.severity !== 'ALL') params.set('severity', filter.severity);
    if (filter?.botId) params.set('botId', filter.botId);
    if (filter?.correlationId) params.set('correlationId', filter.correlationId);
    if (filter?.limit) params.set('limit', String(filter.limit));
    const q = params.toString();
    return apiJson<CoreTelemetrySnapshot>(`/api/system/telemetry${q ? `?${q}` : ''}`);
  },
  getJobTraces: (filter?: {
    botId?: string;
    status?: JobTraceFinalStatus | 'ALL';
    errorCategory?: CoreErrorCategory | 'ALL';
    jobType?: string;
    failedOnly?: boolean;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.botId) params.set('botId', filter.botId);
    if (filter?.status && filter.status !== 'ALL') params.set('status', filter.status);
    if (filter?.errorCategory && filter.errorCategory !== 'ALL') {
      params.set('errorCategory', filter.errorCategory);
    }
    if (filter?.jobType) params.set('jobType', filter.jobType);
    if (filter?.failedOnly) params.set('failedOnly', '1');
    if (filter?.limit) params.set('limit', String(filter.limit));
    const q = params.toString();
    return apiJson<JobTraceQuerySnapshot>(`/api/system/traces${q ? `?${q}` : ''}`);
  },
  getJobTraceDetail: (traceId: string) =>
    apiJson<{ trace: JobTraceRecord }>(`/api/system/traces/${encodeURIComponent(traceId)}`),
  getIncidentOverview: (filter?: { botId?: string; limit?: number }) => {
    const params = new URLSearchParams();
    if (filter?.botId) params.set('botId', filter.botId);
    if (filter?.limit) params.set('limit', String(filter.limit));
    const q = params.toString();
    return apiJson<IncidentOverviewSnapshot>(
      `/api/system/incidents/overview${q ? `?${q}` : ''}`
    );
  },
  getWhatsAppPrivacyStatus: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<WhatsAppPrivacyStatusSnapshot>('/api/bot/privacy', requestInit),
  updateWhatsAppPrivacySettings: (patch: Partial<WhatsAppPrivacySettings>) =>
    apiJson<WhatsAppPrivacyStatusSnapshot>('/api/bot/privacy', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  syncWhatsAppPrivacy: () =>
    apiJson<WhatsAppPrivacyStatusSnapshot>('/api/bot/privacy/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  runAiAssist: (input: {
    mode: AiAssistMode;
    promptText: string;
    language?: 'id' | 'en';
  }) =>
    apiJson<{ configured: boolean; provider?: AiProviderId; model: string; output: string }>(
      '/api/bot/ai/assist',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  generateAiWorkflowDraft: (input: { promptText: string; language?: 'id' | 'en' }) =>
    apiJson<{
      configured: boolean;
      provider: string;
      model: string;
      preview: AiWorkflowDraftPreview;
    }>('/api/bot/ai/workflow-draft', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Multi-Bot Management
  setActiveBotContext: (botId: string) => {
    const next = (botId || 'default').trim() || 'default';
    if (next !== currentActiveBotId) {
      const prevBotId = currentActiveBotId;
      currentActiveBotId = next;
      currentBotContextEpoch += 1;
      for (const [key, entry] of inFlightControlGets.entries()) {
        if (entry.scopedToBot && entry.requestBotId === prevBotId) {
          inFlightControlGets.delete(key);
        }
      }
    }
  },
  getActiveBotContext: () => currentActiveBotId,
  getMultiBotsSnapshot: () => apiJson<MultiBotSnapshot>('/api/bots'),
  setActiveBot: (botId: string) =>
    apiJson<MultiBotSnapshot>('/api/bots/active', {
      method: 'POST',
      body: JSON.stringify({ botId }),
    }),
  updateGlobalBotConfig: (config: Partial<AutoReadStoryConfig>, applyToExistingBots = false) =>
    apiJson<MultiBotSnapshot>('/api/bots/global-config', {
      method: 'PUT',
      body: JSON.stringify({ config, applyToExistingBots }),
    }),
  createBotInstance: (payload: { label: string; id?: string; inheritGlobalConfig?: boolean }) =>
    apiJson<{ bot: BotInstanceSummary; snapshot: MultiBotSnapshot }>('/api/bots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBotInstance: (botId: string, patch: { label?: string; enabled?: boolean }) =>
    apiJson<{ bot: BotInstanceSummary; snapshot: MultiBotSnapshot }>(
      `/api/bots/${encodeURIComponent(botId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    ),
  getBotConfigDiagnostics: () => apiJson<ConfigDiagnosticsInfo>('/api/bot/config/diagnostics'),
  getBotInstanceConfig: (botId: string) =>
    apiJson<AutoReadStoryConfig>(`/api/bots/${encodeURIComponent(botId)}/config`),
  getBotInstanceConfigDiagnostics: (botId: string) =>
    apiJson<ConfigDiagnosticsInfo>(`/api/bots/${encodeURIComponent(botId)}/config/diagnostics`),
  updateBotInstanceConfig: (botId: string, patch: Partial<AutoReadStoryConfig>) =>
    apiJson<AutoReadStoryConfig>(`/api/bots/${encodeURIComponent(botId)}/config`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  startBotInstance: (botId: string) =>
    apiJson<BotRuntimeInfo>(`/api/bots/${encodeURIComponent(botId)}/start`, { method: 'POST' }),
  stopBotInstance: (botId: string) =>
    apiJson<BotRuntimeInfo>(`/api/bots/${encodeURIComponent(botId)}/stop`, { method: 'POST' }),
  reconnectBotInstance: (botId: string) =>
    apiJson<BotRuntimeInfo>(`/api/bots/${encodeURIComponent(botId)}/reconnect`, {
      method: 'POST',
    }),
  requestBotQrPairing: (botId: string, isRefresh = false) =>
    apiJson<BotRuntimeInfo>(`/api/bots/${encodeURIComponent(botId)}/qr/request`, {
      method: 'POST',
      body: JSON.stringify({ isRefresh }),
    }),
  requestBotPairingCode: (botId: string, phoneNumber: string) =>
    apiJson<{ code: string; info: BotRuntimeInfo }>(
      `/api/bots/${encodeURIComponent(botId)}/pairing-code`,
      {
        method: 'POST',
        body: JSON.stringify({ phoneNumber }),
      }
    ),
  deleteBotSessionInstance: (botId: string) =>
    apiJson<BotRuntimeInfo>(`/api/bots/${encodeURIComponent(botId)}/session`, {
      method: 'DELETE',
    }),
  removeBotInstance: (botId: string) =>
    apiJson<MultiBotSnapshot>(`/api/bots/${encodeURIComponent(botId)}`, { method: 'DELETE' }),

  // CUYARA Plugins Store
  getPluginStoreSnapshot: () => apiJson<PluginStoreSnapshot>('/api/bot/plugins/store'),
  installStorePlugin: (id: string) =>
    apiJson<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }>(
      `/api/bot/plugins/store/${encodeURIComponent(id)}/install`,
      { method: 'POST' }
    ),
  toggleStorePlugin: (id: string, enabled: boolean) =>
    apiJson<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }>(
      `/api/bot/plugins/store/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ enabled }) }
    ),
  uninstallStorePlugin: (id: string) =>
    apiJson<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }>(
      `/api/bot/plugins/store/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  // AI Provider Settings (Encrypted API Keys)
  getAiSettings: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<AiProviderPublicSettings>('/api/bot/ai/settings', requestInit),
  updateAiSettings: (input: {
    activeProvider?: AiProviderId;
    enabled?: boolean;
    systemPrompt?: string;
    provider?: AiProviderId;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  }) =>
    apiJson<AiProviderPublicSettings>('/api/bot/ai/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  testAiConnection: (provider?: AiProviderId) =>
    apiJson<AiProviderTestResult>('/api/bot/ai/test', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),
  deleteAiProviderKey: (provider: AiProviderId) =>
    apiJson<AiProviderPublicSettings>(`/api/bot/ai/settings/${encodeURIComponent(provider)}`, {
      method: 'DELETE',
    }),
  resetAiSettings: () =>
    apiJson<AiProviderPublicSettings>('/api/bot/ai/reset', { method: 'POST' }),

  // CUYARA Business Store
  getStoreSnapshot: () => apiJson<StoreSnapshot>('/api/bot/store'),
  updateStoreProfile: (patch: Partial<StoreProfile>) =>
    apiJson<StoreSnapshot>('/api/bot/store/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  uploadStoreLogo: (imageBase64: string) =>
    apiJson<StoreSnapshot>('/api/bot/store/profile/logo', {
      method: 'POST',
      body: JSON.stringify({ imageBase64 }),
    }),
  upsertStoreProduct: (input: {
    id?: string;
    sku?: string;
    name: string;
    category?: string;
    price: number;
    stock: number;
    status?: StoreProductStatus;
    description?: string;
    variants?: StoreProductVariant[];
    imageBase64?: string;
    removeImage?: boolean;
  }) =>
    apiJson<StoreSnapshot>('/api/bot/store/products', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStoreProduct: (id: string) =>
    apiJson<StoreSnapshot>(`/api/bot/store/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createStoreOrder: (input: {
    customerName: string;
    customerPhone: string;
    botId?: string;
    items: Array<{ productIdOrSku: string; variantName?: string; qty: number }>;
    note?: string;
  }) =>
    apiJson<{ order: StoreSnapshot['orders'][number]; snapshot: StoreSnapshot }>(
      '/api/bot/store/orders',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  updateStoreOrderStatus: (
    id: string,
    patch: {
      orderStatus?: StoreOrderStatus;
      paymentStatus?: StorePaymentStatus;
      paymentRef?: string;
      note?: string;
    }
  ) =>
    apiJson<StoreSnapshot>(`/api/bot/store/orders/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteStoreOrder: (id: string) =>
    apiJson<StoreSnapshot>(`/api/bot/store/orders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Payment Settings & Static / Dynamic QRIS
  getPaymentSettings: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<PaymentSettingsPublic>('/api/bot/payments', requestInit),
  updatePaymentGeneral: (input: {
    botScope?: 'GLOBAL' | 'SPECIFIC';
    assignedBotId?: string;
    bankAccounts?: BankAccountEntry[];
    ewallets?: EwalletAccountEntry[];
    paymentNote?: string;
    staticQrisEnabled?: boolean;
  }) =>
    apiJson<PaymentSettingsPublic>('/api/bot/payments/general', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  uploadStaticQris: (imageBase64: string, emvcoPayload?: string) =>
    apiJson<PaymentSettingsPublic>('/api/bot/payments/static-qris', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, emvcoPayload }),
    }),
  removeStaticQris: () =>
    apiJson<PaymentSettingsPublic>('/api/bot/payments/static-qris', { method: 'DELETE' }),
  updateDynamicQrisConfig: (input: {
    dynamicQrisEnabled?: boolean;
    dynamicProvider?: DynamicQrisProvider;
    dynamicMerchantId?: string;
    dynamicMerchantName?: string;
    dynamicSandboxMode?: boolean;
    dynamicCustomEndpointUrl?: string;
    dynamicExpiryMinutes?: number;
    emvcoPayload?: string;
    serverKey?: string;
    webhookSecret?: string;
    clearSecrets?: boolean;
  }) =>
    apiJson<PaymentSettingsPublic>('/api/bot/payments/dynamic-qris', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  createDynamicQris: (input: { amount: number; orderCode?: string; customerName?: string }) =>
    apiJson<{ transaction: DynamicQrisTransaction; qrDataUrl: string }>(
      '/api/bot/payments/dynamic-qris/create',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  confirmPaymentTransaction: (txId: string, status: 'PAID' | 'FAILED' | 'EXPIRED') =>
    apiJson<{ transaction: DynamicQrisTransaction; orderUpdated: boolean }>(
      `/api/bot/payments/transactions/${encodeURIComponent(txId)}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify({ status }),
      }
    ),

  // User Guide Doc
  getUserGuideDoc: () => apiJson<{ content: string }>('/api/bot/docs/user-guide'),

  // Sanitized Device City/Region Context (never raw GPS coordinates)
  getDeviceContext: () =>
    apiJson<{
      locationLabel: string;
      locationPermissionGranted: boolean;
      source: 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE';
      updatedAtMs: number;
    }>('/api/system/device-context'),
  updateDeviceContext: (input: {
    locationLabel?: string;
    locationPermissionGranted?: boolean;
    source?: 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE';
  }) =>
    apiJson<{
      locationLabel: string;
      locationPermissionGranted: boolean;
      source: 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE';
      updatedAtMs: number;
    }>('/api/system/device-context', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  // Multi-User Auth & Admin Control
  getHealth: () =>
    apiJson<{ ok: boolean; runtime: string; timestampMs: number; uptimeSec?: number; authEnforced?: boolean }>(
      '/api/health',
      undefined,
      true
    ),
  getAuthStatus: () => apiJson<AuthStatusPayload>('/api/auth/status', undefined, true),
  bootstrapAdmin: (payload: {
    username: string;
    displayName?: string;
    password: string;
    pin?: string;
  }) =>
    apiJson<{
      user: AuthUserAccount;
      token: string;
      ownerToken?: string;
      ownerExpiresAtMs?: number;
      reauthToken?: string;
      reauthExpiresAtMs?: number;
      recoveryCodes?: string[];
      pinSetupError?: string;
    }>(
      '/api/auth/bootstrap-admin',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  registerAccount: (payload: { username: string; displayName?: string; password: string }) =>
    apiJson<{ user: AuthUserAccount; token: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  loginAccount: (payload: { username: string; password: string }) =>
    apiJson<{
      user: AuthUserAccount;
      token: string;
      ownerToken?: string;
      ownerExpiresAtMs?: number;
    }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  loginWithPin: (pin: string) =>
    apiJson<{
      ok: boolean;
      ownerToken: string;
      ownerExpiresAtMs: number;
      reauthToken: string;
      reauthExpiresAtMs: number;
      displayName: string;
      user?: AuthUserAccount;
      token?: string;
    }>(
      '/api/auth/login-pin',
      { method: 'POST', body: JSON.stringify({ pin }) },
      true
    ),
  recoverOwnerPassword: (payload: {
    recoveryCode?: string;
    currentPin?: string;
    newPassword: string;
    newPin?: string;
    username?: string;
  }) =>
    apiJson<{
      ok: boolean;
      user: AuthUserAccount;
      token: string;
      ownerToken?: string;
      ownerExpiresAtMs?: number;
      reauthToken?: string;
      reauthExpiresAtMs?: number;
      remainingRecoveryCodes?: number;
      usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP' | 'LOCAL_OWNER_PIN';
    }>(
      '/api/auth/recover-password',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  logoutAccount: () =>
    apiJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, true),
  listUsers: () =>
    apiJson<{ users: AuthUserAccount[]; policy: AuthPolicyPayload }>('/api/auth/users'),
  createUser: (payload: {
    username: string;
    displayName?: string;
    password: string;
    role?: 'ADMIN' | 'USER';
    maxBots?: number;
  }) =>
    apiJson<AuthUserAccount>('/api/auth/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUser: (
    userId: string,
    patch: { displayName?: string; disabled?: boolean; maxBots?: number; newPassword?: string }
  ) =>
    apiJson<AuthUserAccount>(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  updateAuthPolicy: (patch: { allowSelfRegistration?: boolean; defaultMaxBotsPerUser?: number }) =>
    apiJson<AuthPolicyPayload>('/api/auth/policy', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // Local Owner Security (PIN/Password, Re-Auth, Recovery)
  getOwnerSecurityStatus: () =>
    apiJson<LocalOwnerStatusPayload>('/api/security/owner/status', undefined, true),
  setupLocalOwner: (payload: { displayName?: string; pin: string }) =>
    apiJson<{
      ok: boolean;
      ownerToken: string;
      ownerExpiresAtMs: number;
      reauthToken: string;
      reauthExpiresAtMs: number;
      recoveryCodes: string[];
      displayName: string;
    }>(
      '/api/security/owner/setup',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  unlockLocalOwner: (pin: string) =>
    apiJson<{
      ok: boolean;
      ownerToken: string;
      ownerExpiresAtMs: number;
      reauthToken: string;
      reauthExpiresAtMs: number;
      displayName: string;
    }>(
      '/api/security/owner/unlock',
      { method: 'POST', body: JSON.stringify({ pin }) },
      true
    ),
  lockLocalOwner: () =>
    apiJson<{ ok: boolean }>('/api/security/owner/lock', { method: 'POST' }, true),
  reauthLocalOwner: (pin: string) =>
    apiJson<{ ok: boolean; reauthToken: string; reauthExpiresAtMs: number }>(
      '/api/security/owner/reauth',
      { method: 'POST', body: JSON.stringify({ pin }) },
      true
    ),
  changeLocalOwnerPin: (payload: { currentPin: string; newPin: string; displayName?: string }) =>
    apiJson<{
      ok: boolean;
      ownerToken: string;
      ownerExpiresAtMs: number;
      reauthToken: string;
      reauthExpiresAtMs: number;
      displayName: string;
    }>('/api/security/owner/change-pin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  regenerateRecoveryCodes: (pin: string) =>
    apiJson<{ ok: boolean; recoveryCodes: string[] }>(
      '/api/security/owner/recovery-codes/regenerate',
      { method: 'POST', body: JSON.stringify({ pin }) }
    ),
  recoverLocalOwnerPin: (payload: { recoveryCode: string; newPin: string }) =>
    apiJson<{
      ok: boolean;
      ownerToken: string;
      ownerExpiresAtMs: number;
      reauthToken: string;
      reauthExpiresAtMs: number;
      remainingRecoveryCodes: number;
      usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP';
    }>(
      '/api/security/owner/recover',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  // Local Web Dashboard (#DASBOR) LAN Control
  getLanDashboardStatus: () =>
    apiJson<LanDashboardStatusPayload>('/api/dashboard/lan/status'),
  startLanDashboard: (port?: number) =>
    apiJson<LanDashboardStatusPayload>('/api/dashboard/lan/start', {
      method: 'POST',
      body: JSON.stringify(port ? { port } : {}),
    }),
  stopLanDashboard: () =>
    apiJson<LanDashboardStatusPayload>('/api/dashboard/lan/stop', { method: 'POST' }),
  issueLanDashboardToken: (payload?: {
    label?: string;
    ttlMinutes?: number;
    botId?: string;
    scope?: LanPermissionScope;
    autoStart?: boolean;
  }) =>
    apiJson<{
      ok: boolean;
      token: string;
      record: LanDashboardTokenInfo;
      url: string;
      localUrl: string;
      lanIps: string[];
      port: number;
      expiresAtMs: number;
    }>('/api/dashboard/lan/tokens', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
  revokeLanDashboardToken: (tokenId: string) =>
    apiJson<{ ok: boolean }>(`/api/dashboard/lan/tokens/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    }),
  revokeAllLanDashboardTokens: () =>
    apiJson<{ ok: boolean; revokedCount: number }>('/api/dashboard/lan/tokens/revoke-all', {
      method: 'POST',
    }),
  listLanPairings: () =>
    apiJson<{ pairings: LanPairingChallengeInfo[] }>('/api/dashboard/lan/pairings'),
  createLanPairing: (payload?: {
    deviceLabel?: string;
    scope?: LanPermissionScope;
    botId?: string;
    ttlMinutes?: number;
    autoStart?: boolean;
  }) =>
    apiJson<{
      ok: boolean;
      pairing: LanPairingChallengeInfo;
      status: LanDashboardStatusPayload;
    }>('/api/dashboard/lan/pairings', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
  claimLanPairing: (payload: { pairingCode: string; deviceLabel?: string }) =>
    apiJson<{
      ok: boolean;
      token: string;
      record: LanDashboardTokenInfo;
      pairing: LanPairingChallengeInfo;
      url: string;
      localUrl: string;
      lanIps: string[];
      port: number;
      expiresAtMs: number;
    }>('/api/dashboard/lan/pairings/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true),
  revokeLanPairing: (pairingId: string) =>
    apiJson<{ ok: boolean }>(`/api/dashboard/lan/pairings/${encodeURIComponent(pairingId)}`, {
      method: 'DELETE',
    }),
  getLanAuditLogs: (limit = 80) =>
    apiJson<{ auditLogs: LanRemoteAuditEntry[] }>(
      `/api/dashboard/lan/audit?limit=${encodeURIComponent(limit)}`
    ),

  // WhatsApp Channel Auto-Follow
  getNewsletterStatus: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<NewsletterAutoFollowSnapshot>('/api/bot/newsletter', requestInit),
  runNewsletterAutoFollow: () =>
    apiJson<NewsletterAutoFollowSnapshot>('/api/bot/newsletter/run', { method: 'POST' }),
  addNewsletterChannel: (target: string) =>
    apiJson<NewsletterAutoFollowSnapshot>('/api/bot/newsletter/channels', {
      method: 'POST',
      body: JSON.stringify({ target }),
    }),
  removeNewsletterChannel: (id: string) =>
    apiJson<NewsletterAutoFollowSnapshot>(
      `/api/bot/newsletter/channels/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  // Student Workspace & Offline Productivity API
  getStudentSnapshot: () => apiJson<StudentWorkspaceClientSnapshot>('/api/student/snapshot'),
  exportStudentBundle: () =>
    apiJson<Record<string, unknown>>('/api/student/export', { method: 'POST' }),
  importStudentBundle: (bundle: unknown, mode: 'MERGE' | 'REPLACE' = 'MERGE') =>
    apiJson<{ ok: boolean; importedDomains: string[]; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/import',
      { method: 'POST', body: JSON.stringify({ bundle, mode }) }
    ),
  upsertStudentCourse: (input: Partial<StudentCourse> & { name: string }) =>
    apiJson<{ item: StudentCourse; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/planner/course',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  deleteStudentCourse: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/planner/course/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  upsertStudentSchedule: (
    input: Partial<StudyScheduleBlock> & {
      courseName: string;
      dayOfWeek: number;
      startTimeHhMm: string;
      endTimeHhMm: string;
    }
  ) =>
    apiJson<{ item: StudyScheduleBlock; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/planner/schedule',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  deleteStudentSchedule: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/planner/schedule/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  upsertStudentTask: (input: Partial<StudyTask> & { title: string }) =>
    apiJson<{ item: StudyTask; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/planner/task',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  deleteStudentTask: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/planner/task/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  updateStudentGoals: (patch: Partial<StudyGoals>) =>
    apiJson<{ goals: StudyGoals; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/planner/goals',
      { method: 'POST', body: JSON.stringify(patch) }
    ),
  updateStudentFocusConfig: (patch: Partial<FocusConfig>) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/focus/config', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  controlStudentFocus: (
    action: 'START' | 'PAUSE' | 'RESUME' | 'RESET' | 'COMPLETE',
    opts?: {
      phase?: FocusPhase;
      durationMinutes?: number;
      linkedTaskId?: string | null;
      linkedCourse?: string;
    }
  ) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/focus/control', {
      method: 'POST',
      body: JSON.stringify({ action, ...opts }),
    }),
  upsertFlashcardDeck: (input: { id?: string; title: string; subject?: string; description?: string }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/flashcards/deck', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteFlashcardDeck: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/flashcards/deck/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  upsertFlashcard: (input: {
    id?: string;
    deckId: string;
    front: string;
    back: string;
    hint?: string;
    tags?: string[];
  }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/flashcards/card', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteFlashcard: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/flashcards/card/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  reviewFlashcard: (id: string, quality: 0 | 1 | 2 | 3 | 4 | 5) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/flashcards/card/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ quality }) }
    ),
  upsertStudentNote: (input: Partial<SmartNote> & { title: string; content: string }) =>
    apiJson<{ note: SmartNote; snapshot: StudentWorkspaceClientSnapshot }>('/api/student/notes', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentNote: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/notes/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  runStudentNoteAiAssist: (content: string, action: 'SUMMARIZE' | 'CLEANUP' | 'FLASHCARDS') =>
    apiJson<{ configured: boolean; output: string; provider?: string; note: string }>(
      '/api/student/notes/ai-assist',
      { method: 'POST', body: JSON.stringify({ content, action }) }
    ),
  upsertStudentAssignment: (input: Partial<AssignmentItem> & { title: string }) =>
    apiJson<{
      assignment: AssignmentItem;
      activeAlarms: StudentWorkspaceClientSnapshot['activeAlarms'];
      snapshot: StudentWorkspaceClientSnapshot;
    }>('/api/student/assignments', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentAssignment: (id: string) =>
    apiJson<{
      deleted: boolean;
      removedAlarmId: string | null;
      activeAlarms: StudentWorkspaceClientSnapshot['activeAlarms'];
      snapshot: StudentWorkspaceClientSnapshot;
    }>(`/api/student/assignments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  evaluateStudentCalc: (expression: string, angleMode: AngleMode) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/calc/evaluate', {
      method: 'POST',
      body: JSON.stringify({ expression, angleMode }),
    }),
  clearStudentCalc: () =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/calc/clear', {
      method: 'POST',
    }),
  updateStudentGpa: (input: {
    scale?: GpaGradeScaleEntry[];
    courses?: GpaCourseEntry[];
    targetGpa?: number | null;
  }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/gpa', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  addStudentCitation: (input: CitationInput) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/citations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentCitation: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/citations/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  upsertStudentTemplate: (input: { id?: string; name: string; category?: string; content: string }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/templates', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentTemplate: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/templates/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  addStudentFinanceTx: (input: {
    type: FinanceEntryType;
    amount: number;
    category?: string;
    note?: string;
    dateYmd?: string;
  }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/finance/transaction', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentFinanceTx: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/finance/transaction/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  updateStudentFinanceBudget: (monthlyBudget: number, categoryBudgets?: Record<string, number>) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/finance/budget', {
      method: 'POST',
      body: JSON.stringify({ monthlyBudget, categoryBudgets }),
    }),
  downloadStudentFinanceCsv: async (): Promise<string> => {
    const res = await fetch(getApiUrl('/api/student/finance/export.csv'), {
      credentials: 'include',
      headers: {
        ...getAuthHeaders(),
        'x-bot-id': currentActiveBotId,
      },
    });
    if (!res.ok) throw new Error('Gagal mengunduh CSV keuangan Student Workspace.');
    return res.text();
  },
  addStudentArchive: (input: {
    scope?: 'TENANT' | 'BOT';
    kind: ArchiveKind;
    title: string;
    content: string;
    tags?: string[];
  }) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>('/api/student/archive', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteStudentArchive: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/archive/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  sendOrQueueWaMessage: (input: {
    targetJid: string;
    messageText: string;
    kind?: 'PRODUCTIVITY' | 'ANNOUNCEMENT' | 'REMINDER';
  }) =>
    apiJson<{
      sent: boolean;
      queued: boolean;
      deduplicated?: boolean;
      snapshot: StudentWorkspaceClientSnapshot;
    }>('/api/student/wa/queue', { method: 'POST', body: JSON.stringify(input) }),
  cancelWaQueueItem: (id: string) =>
    apiJson<{ snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/wa/queue/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),
  flushWaQueue: () =>
    apiJson<{ sentCount: number; failedCount: number; remainingCount: number; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/wa/queue/flush',
      { method: 'POST' }
    ),
  createAnnouncementDraft: (input: {
    targetGroupJids: string[];
    targetGroupNames?: string[];
    messageText: string;
  }) =>
    apiJson<{ draft: StudentWorkspaceClientSnapshot['waQueue']['announcements'][number]; snapshot: StudentWorkspaceClientSnapshot }>(
      '/api/student/wa/announcement/draft',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  confirmAnnouncementDraft: (token: string) =>
    apiJson<{ ok: boolean; sentGroups: string[]; queuedGroups: string[]; snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/wa/announcement/${encodeURIComponent(token)}/confirm`,
      { method: 'POST' }
    ),
  cancelAnnouncementDraft: (token: string) =>
    apiJson<{ cancelled: boolean; snapshot: StudentWorkspaceClientSnapshot }>(
      `/api/student/wa/announcement/${encodeURIComponent(token)}/cancel`,
      { method: 'POST' }
    ),

  // Personal Reminder & To-Do
  getPersonalReminders: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<PersonalReminderTodoSnapshot>('/api/bot/personal-reminders', requestInit),
  updatePersonalReminderSettings: (patch: {
    ownerNotificationJid?: string;
    defaultChannel?: PersonalReminderChannel;
    timeZone?: string;
  }) =>
    apiJson<PersonalReminderTodoSnapshot>('/api/bot/personal-reminders/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  upsertPersonalReminder: (input: {
    id?: string;
    title?: string;
    message: string;
    scheduleDateYmd?: string;
    scheduleTimeHhMm?: string;
    nextTriggerAtMs?: number;
    repeat?: PersonalReminderRepeat;
    timeZone?: string;
    channel?: PersonalReminderChannel;
    targetJid?: string;
    snoozeMinutesDefault?: number;
  }) =>
    apiJson<{ item: PersonalReminderItem; snapshot: PersonalReminderTodoSnapshot }>(
      '/api/bot/personal-reminders/reminders',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  snoozePersonalReminder: (id: string, minutes?: number) =>
    apiJson<{ item: PersonalReminderItem; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/snooze`,
      { method: 'POST', body: JSON.stringify({ minutes }) }
    ),
  completePersonalReminder: (id: string) =>
    apiJson<{ item: PersonalReminderItem; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/complete`,
      { method: 'POST' }
    ),
  reactivatePersonalReminder: (id: string) =>
    apiJson<{ item: PersonalReminderItem; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/reactivate`,
      { method: 'POST' }
    ),
  deletePersonalReminder: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  clearPersonalReminderLogs: () =>
    apiJson<PersonalReminderTodoSnapshot>('/api/bot/personal-reminders/logs', {
      method: 'DELETE',
    }),
  upsertPersonalTodo: (input: {
    id?: string;
    title: string;
    notes?: string;
    priority?: PersonalTodoPriority;
    dueDateYmd?: string;
    dueTimeHhMm?: string;
    completed?: boolean;
  }) =>
    apiJson<{ item: PersonalTodoItem; snapshot: PersonalReminderTodoSnapshot }>(
      '/api/bot/personal-reminders/todos',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  togglePersonalTodo: (id: string, completed?: boolean) =>
    apiJson<{ item: PersonalTodoItem; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/todos/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ completed }) }
    ),
  deletePersonalTodo: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: PersonalReminderTodoSnapshot }>(
      `/api/bot/personal-reminders/todos/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  clearCompletedPersonalTodos: () =>
    apiJson<{ cleared: number; snapshot: PersonalReminderTodoSnapshot }>(
      '/api/bot/personal-reminders/todos/clear-completed',
      { method: 'POST' }
    ),

  // Personal Vault / Save Anything
  getPersonalVault: (
    filter?: {
      q?: string;
      itemType?: PersonalVaultItemType | 'ALL';
      category?: string;
      tag?: string;
      sender?: string;
      favoriteOnly?: boolean;
      dateFromYmd?: string;
      dateToYmd?: string;
    },
    requestInit?: { signal?: AbortSignal }
  ) => {
    const params = new URLSearchParams();
    if (filter?.q) params.set('q', filter.q);
    if (filter?.itemType && filter.itemType !== 'ALL') params.set('itemType', filter.itemType);
    if (filter?.category && filter.category !== 'ALL') params.set('category', filter.category);
    if (filter?.tag) params.set('tag', filter.tag);
    if (filter?.sender) params.set('sender', filter.sender);
    if (filter?.favoriteOnly) params.set('favoriteOnly', '1');
    if (filter?.dateFromYmd) params.set('dateFromYmd', filter.dateFromYmd);
    if (filter?.dateToYmd) params.set('dateToYmd', filter.dateToYmd);
    const qs = params.toString();
    return apiJson<PersonalVaultSnapshot>(`/api/bot/vault${qs ? `?${qs}` : ''}`, requestInit);
  },
  saveManualVaultItem: (input: {
    itemType?: PersonalVaultItemType;
    title?: string;
    textContent?: string;
    note?: string;
    category?: string;
    tags?: string[];
    favorite?: boolean;
    mediaBase64?: string;
    mimeType?: string;
    fileName?: string;
  }) =>
    apiJson<{ item: PersonalVaultItem; snapshot: PersonalVaultSnapshot }>('/api/bot/vault/items', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateVaultItem: (
    id: string,
    patch: { title?: string; note?: string; category?: string; tags?: string[]; favorite?: boolean }
  ) =>
    apiJson<{ item: PersonalVaultItem; snapshot: PersonalVaultSnapshot }>(
      `/api/bot/vault/items/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(patch) }
    ),
  deleteVaultItem: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: PersonalVaultSnapshot }>(
      `/api/bot/vault/items/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  clearPersonalVault: () =>
    apiJson<{ cleared: number; snapshot: PersonalVaultSnapshot }>('/api/bot/vault/clear', {
      method: 'POST',
    }),
  exportPersonalVaultJson: async (): Promise<string> => {
    const res = await fetch(getApiUrl('/api/bot/vault/export'), {
      credentials: 'include',
      headers: {
        ...getAuthHeaders(),
        'x-bot-id': currentActiveBotId,
      },
    });
    if (!res.ok) throw new Error('Gagal mengekspor data Personal Vault.');
    return res.text();
  },
  getVaultItemFileUrl: (id: string, download = false): string =>
    buildAuthenticatedMediaUrl(`/api/bot/vault/items/${encodeURIComponent(id)}/file`, {
      download,
      botId: currentActiveBotId,
    }),

  // CUYARA Complete Group Automation Suite
  getGroupAutomationSnapshot: () =>
    apiJson<GroupManagementCenterSnapshot>('/api/bot/group-automation/snapshot'),
  updateGroupAutomationConfig: (input: {
    scope: 'GLOBAL' | 'ACCOUNT' | 'GROUP';
    groupJid?: string;
    patch: Partial<GroupFeatureSuiteConfig>;
  }) =>
    apiJson<GroupManagementCenterSnapshot>('/api/bot/group-automation/config', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  resetGroupAutomationOverride: (groupJid: string) =>
    apiJson<GroupManagementCenterSnapshot>('/api/bot/group-automation/group-reset', {
      method: 'POST',
      body: JSON.stringify({ groupJid }),
    }),
  toggleGroupAutomationFeature: (input: {
    featureId: string;
    enabled: boolean;
    scope: 'GLOBAL' | 'ACCOUNT' | 'GROUP';
    groupJid?: string;
    autoDeleteCommand?: boolean;
    cooldownSec?: number;
  }) =>
    apiJson<GroupManagementCenterSnapshot>('/api/bot/group-automation/toggle', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  upsertGroupAutoReplyRule: (input: {
    id?: string;
    groupJid: string;
    name: string;
    keywords: string[];
    matchMode?: 'contains' | 'exact' | 'startsWith';
    replyText: string;
    priority?: number;
    cooldownSec?: number;
    enabled?: boolean;
  }) =>
    apiJson<{ rule: GroupAutoReplyRule; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/auto-reply',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  deleteGroupAutoReplyRule: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/auto-reply/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  upsertGroupAutoReactRule: (input: {
    id?: string;
    groupJid: string;
    keywords: string[];
    emoji: string;
    cooldownSec?: number;
    enabled?: boolean;
  }) =>
    apiJson<{ rule: GroupAutoReactRule; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/auto-react',
      { method: 'POST', body: JSON.stringify(input) }
    ),
  deleteGroupAutoReactRule: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/auto-react/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  addGroupManualWarning: (input: {
    groupJid: string;
    participantJid: string;
    reason?: string;
  }) =>
    apiJson<{
      entry: GroupWarningEntry;
      maxWarnings: number;
      reachedMax: boolean;
      snapshot: GroupManagementCenterSnapshot;
    }>('/api/bot/group-automation/warnings', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  resetGroupAutomationWarnings: (groupJid?: string, participantJid?: string) =>
    apiJson<{ cleared: number; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/warnings/reset',
      {
        method: 'POST',
        body: JSON.stringify({ groupJid, participantJid }),
      }
    ),
  exportGroupAutomationConfigBackup: () =>
    apiJson<Record<string, unknown>>('/api/bot/group-automation/config-backup/export', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  importGroupAutomationConfigBackup: (bundle: Record<string, unknown>) =>
    apiJson<{ ok: boolean; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/config-backup/import',
      {
        method: 'POST',
        body: JSON.stringify(bundle),
      }
    ),
  exportGroupLocalChatBackup: (input: {
    groupJid: string;
    groupSubject?: string;
    consentConfirmed: boolean;
    format: 'json' | 'txt';
    passphrase?: string;
  }) =>
    apiJson<{
      fileName: string;
      mimeType: string;
      encrypted: boolean;
      messageCount: number;
      content: string | EncryptedBackupEnvelope;
      honestScopeNote: string;
    }>('/api/bot/group-automation/chat-backup/export', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  executeGroupDashboardAction: (input: {
    action: string;
    groupJid: string;
    text?: string;
    targetJids?: string[];
    pollQuestion?: string;
    pollOptions?: string[];
    multiSelect?: boolean;
  }) =>
    apiJson<{
      ok: boolean;
      action: string;
      detail: string;
      data?: unknown;
      snapshot: GroupManagementCenterSnapshot;
    }>('/api/bot/group-automation/action', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  getGroupReliabilityReport: () =>
    apiJson<SystemReliabilityReport>('/api/bot/group-automation/reliability'),
  dryRunGroupModeration: (input: {
    groupJid?: string;
    participantJid?: string;
    text: string;
    mentionedJids?: string[];
    senderIsAdmin?: boolean;
    botIsAdmin?: boolean;
  }) =>
    apiJson<{
      exemptedAdmin: boolean;
      whitelistedMember?: boolean;
      duplicateSuppressed?: boolean;
      simulated?: boolean;
      violated: boolean;
      featureId: string | null;
      policy?: ModerationIntelPolicy;
      riskScore?: number;
      riskLevel?: ModerationRiskLevel;
      signals?: ModerationRiskSignal[];
      reasons: string[];
      shouldDeleteMessage: boolean;
      shouldNotifyWarning: boolean;
      shouldKick: boolean;
      warningCount: number;
      maxWarnings: number;
      matchedDetail: string;
      explanation?: string;
      actionBlockedReason?: string | null;
    }>('/api/bot/group-automation/moderation/dry-run', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  clearGroupMemberRiskProfiles: (groupJid?: string) =>
    apiJson<{ clearedCount: number; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/moderation/profiles/clear',
      {
        method: 'POST',
        body: JSON.stringify({ groupJid }),
      }
    ),
  getGroupAuditLogs: (filter?: {
    source?: AuditActionSource;
    status?: AuditExecutionStatus;
    groupJid?: string;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.source) params.set('source', filter.source);
    if (filter?.status) params.set('status', filter.status);
    if (filter?.groupJid) params.set('groupJid', filter.groupJid);
    if (filter?.limit) params.set('limit', String(filter.limit));
    const q = params.toString();
    return apiJson<{ entries: ConfigAuditEntry[] }>(
      `/api/bot/group-automation/audit${q ? `?${q}` : ''}`
    );
  },
  previewGroupConfigRollback: (versionId: string) =>
    apiJson<ConfigRollbackPreview>(
      `/api/bot/group-automation/versions/${encodeURIComponent(versionId)}/preview`
    ),
  applyGroupConfigRollback: (versionId: string) =>
    apiJson<{ preview: ConfigRollbackPreview; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/versions/${encodeURIComponent(versionId)}/rollback`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    ),
  getGroupWorkflowTemplates: () =>
    apiJson<{
      templates: Array<{
        templateId: string;
        name: string;
        description: string;
        trigger: GroupVisualTriggerType;
        triggerValue?: string;
        scheduleIntervalMinutes?: number;
        conditions: Array<{ type: GroupVisualConditionOperator; value: string }>;
        actions: Array<{
          type: GroupVisualActionType;
          registryFeatureId: string;
          messageTemplate?: string;
          requireBotAdmin?: boolean;
        }>;
        priority: number;
        cooldownSec: number;
      }>;
    }>('/api/bot/group-automation/workflows/templates'),
  upsertGroupVisualWorkflow: (input: {
    id?: string;
    name: string;
    description?: string;
    groupJid?: string;
    enabled?: boolean;
    trigger: GroupVisualTriggerType;
    triggerValue?: string;
    scheduleIntervalMinutes?: number;
    conditions?: Array<{ type: GroupVisualConditionOperator; value: string }>;
    actions: Array<{
      type: GroupVisualActionType;
      registryFeatureId?: string;
      messageTemplate?: string;
      requireBotAdmin?: boolean;
    }>;
    priority?: number;
    cooldownSec?: number;
  }) =>
    apiJson<{ workflow: GroupVisualWorkflow; snapshot: GroupManagementCenterSnapshot }>(
      '/api/bot/group-automation/workflows',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  toggleGroupVisualWorkflow: (id: string, enabled: boolean) =>
    apiJson<{ workflow: GroupVisualWorkflow; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/workflows/${encodeURIComponent(id)}/toggle`,
      {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      }
    ),
  duplicateGroupVisualWorkflow: (id: string) =>
    apiJson<{ workflow: GroupVisualWorkflow; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/workflows/${encodeURIComponent(id)}/duplicate`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    ),
  deleteGroupVisualWorkflow: (id: string) =>
    apiJson<{ deleted: boolean; snapshot: GroupManagementCenterSnapshot }>(
      `/api/bot/group-automation/workflows/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  dryRunGroupVisualWorkflow: (input: {
    workflowId?: string;
    workflowDraft?: {
      name?: string;
      groupJid?: string;
      trigger: GroupVisualTriggerType;
      triggerValue?: string;
      conditions?: Array<{ type: GroupVisualConditionOperator; value: string }>;
      actions: Array<{
        type: GroupVisualActionType;
        registryFeatureId?: string;
        messageTemplate?: string;
        requireBotAdmin?: boolean;
      }>;
      priority?: number;
      cooldownSec?: number;
    };
    groupJid?: string;
    sampleText?: string;
    memberCount?: number;
    botIsAdmin?: boolean;
    afkActive?: boolean;
  }) =>
    apiJson<WorkflowDryRunResult>('/api/bot/group-automation/workflows/dry-run', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  getMultiAccountAutomationOverview: () =>
    apiJson<MultiAccountAutomationSnapshot>('/api/multi-account/automation/overview'),
  setMultiAccountDefaultBot: (botId: string) =>
    apiJson<{ ok: boolean; overview: MultiAccountAutomationSnapshot }>(
      '/api/multi-account/automation/default',
      {
        method: 'POST',
        body: JSON.stringify({ botId }),
      }
    ),
  toggleMultiAccountBotEnabled: (botId: string, enabled: boolean) =>
    apiJson<{ ok: boolean; overview: MultiAccountAutomationSnapshot }>(
      '/api/multi-account/automation/toggle-enabled',
      {
        method: 'POST',
        body: JSON.stringify({ botId, enabled }),
      }
    ),
  updateMultiAccountGroupConfig: (botId: string, patch: Partial<GroupFeatureSuiteConfig>) =>
    apiJson<{
      ok: boolean;
      updatedBotId: string;
      overview: MultiAccountAutomationSnapshot;
      snapshot: GroupManagementCenterSnapshot;
    }>('/api/multi-account/automation/config', {
      method: 'PUT',
      body: JSON.stringify({ botId, patch }),
    }),

  // CUYARA All-in-One Business Center (/api/business/*)
  getBusinessSnapshot: (storeId?: string) =>
    apiJson<BusinessCenterSnapshot>(
      `/api/business/snapshot${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ''}`
    ),
  createBusinessStore: (input: {
    name: string;
    code?: string;
    tagline?: string;
    description?: string;
    phoneNumber?: string;
    address?: string;
    openHours?: string;
    assignedBotMode?: 'GLOBAL' | 'SPECIFIC';
    assignedBotId?: string;
    adminPhones?: string[];
  }) =>
    apiJson<{ store: BusinessStore; snapshot: BusinessCenterSnapshot }>('/api/business/stores', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateBusinessStore: (
    storeId: string,
    patch: Partial<Omit<BusinessStore, 'id' | 'createdAtMs' | 'settings'>> & {
      settings?: Partial<Omit<BusinessStoreSettings, 'whatsappNotifications'>> & {
        whatsappNotifications?: Partial<BusinessStoreSettings['whatsappNotifications']>;
      };
    }
  ) =>
    apiJson<{ store: BusinessStore; snapshot: BusinessCenterSnapshot }>(
      `/api/business/stores/${encodeURIComponent(storeId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    ),
  activateBusinessStore: (storeId: string) =>
    apiJson<BusinessCenterSnapshot>(
      `/api/business/stores/${encodeURIComponent(storeId)}/activate`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    ),
  archiveBusinessStore: (storeId: string, archive = true) =>
    apiJson<{ store: BusinessStore; snapshot: BusinessCenterSnapshot }>(
      `/api/business/stores/${encodeURIComponent(storeId)}/archive`,
      {
        method: 'POST',
        body: JSON.stringify({ archive }),
      }
    ),
  uploadBusinessStoreLogo: (storeId: string, imageBase64: string) =>
    apiJson<{ store: BusinessStore; snapshot: BusinessCenterSnapshot }>(
      `/api/business/stores/${encodeURIComponent(storeId)}/logo`,
      {
        method: 'POST',
        body: JSON.stringify({ imageBase64 }),
      }
    ),
  upsertBusinessCategory: (input: {
    id?: string;
    storeId?: string;
    name: string;
    description?: string;
    sortOrder?: number;
  }) =>
    apiJson<{ category: ProductCategory; snapshot: BusinessCenterSnapshot }>(
      '/api/business/categories',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessCategory: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/categories/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  upsertBusinessProduct: (input: Partial<BusinessProduct> & {
    name: string;
    price: number;
    stock: number;
    imageBase64?: string;
    removeImage?: boolean;
  }) =>
    apiJson<{ product: BusinessProduct; snapshot: BusinessCenterSnapshot }>(
      '/api/business/products',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessProduct: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/products/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  importBusinessProductsCsv: (storeId: string, csvText: string) =>
    apiJson<{ imported: number; errors: string[]; snapshot: BusinessCenterSnapshot }>(
      '/api/business/products/import-csv',
      {
        method: 'POST',
        body: JSON.stringify({ storeId, csvText }),
      }
    ),
  recordBusinessStockMovement: (input: {
    storeId: string;
    productIdOrSku: string;
    type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT';
    qty: number;
    unitCost?: number;
    reason: string;
  }) =>
    apiJson<{
      product: BusinessProduct;
      movement: StockMovementRecord;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/inventory/movement', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  transferBusinessStock: (input: {
    fromStoreId: string;
    toStoreId: string;
    productIdOrSku: string;
    qty: number;
    reason?: string;
  }) =>
    apiJson<{
      fromProduct: BusinessProduct;
      toProduct: BusinessProduct;
      transferId: string;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/inventory/transfer', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  upsertBusinessSupplier: (input: {
    id?: string;
    storeId: string;
    name: string;
    phone: string;
    email?: string;
    address?: string;
    notes?: string;
  }) =>
    apiJson<{ supplier: BusinessSupplier; snapshot: BusinessCenterSnapshot }>(
      '/api/business/suppliers',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  recordBusinessPurchase: (input: {
    storeId: string;
    supplierId?: string;
    supplierName?: string;
    items: Array<{ productIdOrSku: string; qty: number; unitCost: number }>;
    note?: string;
  }) =>
    apiJson<{ purchase: unknown; snapshot: BusinessCenterSnapshot }>('/api/business/purchases', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  upsertBusinessCustomer: (input: {
    id?: string;
    storeId: string;
    name: string;
    phone: string;
    address?: string;
    notes?: string;
    tags?: string[];
    segment?: CustomerSegment;
    marketingOptIn?: boolean;
  }) =>
    apiJson<{ customer: BusinessCustomer; snapshot: BusinessCenterSnapshot }>(
      '/api/business/customers',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  setCustomerOptIn: (storeId: string, phone: string, optIn: boolean) =>
    apiJson<{ customer: BusinessCustomer; snapshot: BusinessCenterSnapshot }>(
      '/api/business/customers/opt-in',
      {
        method: 'POST',
        body: JSON.stringify({ storeId, phone, optIn }),
      }
    ),
  calculateBusinessCart: (input: {
    storeId: string;
    items: CartLineInput[];
    promoCode?: string;
    resellerId?: string;
    manualDiscountAmount?: number;
    shippingCost?: number;
    applyTax?: boolean;
  }) =>
    apiJson<CartCalculationResult>('/api/business/cart/calculate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  createBusinessOrder: (input: {
    storeId?: string;
    idempotencyKey?: string;
    channel?: BusinessOrderChannel;
    customerName: string;
    customerPhone?: string;
    resellerId?: string;
    botId?: string;
    shiftId?: string;
    items: CartLineInput[];
    promoCode?: string;
    manualDiscountAmount?: number;
    shippingCost?: number;
    paymentMethod?: BusinessPaymentMethod;
    paidAmount?: number;
    cashTendered?: number;
    splitLines?: SplitPaymentLine[];
    paymentRef?: string;
    note?: string;
  }) =>
    apiJson<{
      order: BusinessOrder;
      duplicateSkipped: boolean;
      transaction?: BusinessTransaction;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateBusinessOrderStatus: (
    orderIdOrCode: string,
    patch: {
      storeId?: string;
      orderStatus?: BusinessOrderWorkflowStatus;
      paymentStatus?: BusinessPaymentStatus;
      paymentRef?: string;
      note?: string;
    }
  ) =>
    apiJson<{ order: BusinessOrder; snapshot: BusinessCenterSnapshot }>(
      `/api/business/orders/${encodeURIComponent(orderIdOrCode)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    ),
  getBusinessOrderReceipt: (orderIdOrCode: string) =>
    apiJson<{ receiptText: string }>(
      `/api/business/orders/${encodeURIComponent(orderIdOrCode)}/receipt`
    ),
  deleteBusinessOrder: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/orders/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  recordBusinessTransaction: (input: {
    storeId?: string;
    orderIdOrCode: string;
    idempotencyKey?: string;
    method: BusinessPaymentMethod;
    amount: number;
    cashTendered?: number;
    splitLines?: SplitPaymentLine[];
    reference?: string;
    shiftId?: string;
    note?: string;
  }) =>
    apiJson<{
      transaction: BusinessTransaction;
      order: BusinessOrder;
      duplicateSkipped: boolean;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  refundBusinessOrder: (input: {
    storeId?: string;
    orderIdOrCode: string;
    amount?: number;
    method?: BusinessPaymentMethod;
    restockItems?: boolean;
    reason: string;
  }) =>
    apiJson<{
      transaction: BusinessTransaction;
      order: BusinessOrder;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/transactions/refund', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  openCashierShift: (input: { storeId: string; cashierName: string; openingCash: number }) =>
    apiJson<{ shift: CashierShift; snapshot: BusinessCenterSnapshot }>(
      '/api/business/pos/shifts/open',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  closeCashierShift: (
    shiftId: string,
    input: { actualClosingCash: number; closingNote?: string }
  ) =>
    apiJson<{ shift: CashierShift; snapshot: BusinessCenterSnapshot }>(
      `/api/business/pos/shifts/${encodeURIComponent(shiftId)}/close`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  syncOfflinePosBatch: (items: OfflinePosSyncItem[]) =>
    apiJson<{
      outcomes: OfflinePosSyncOutcome[];
      syncedCount: number;
      conflictCount: number;
      duplicateCount: number;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/pos/sync', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  recordBusinessExpense: (input: {
    storeId: string;
    category: ExpenseCategory;
    title: string;
    amount: number;
    note?: string;
    incurredAtMs?: number;
  }) =>
    apiJson<{ expense: BusinessExpense; snapshot: BusinessCenterSnapshot }>(
      '/api/business/expenses',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessExpense: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/expenses/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  getFinancialReport: (params?: {
    storeId?: string | 'ALL';
    period?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
    fromMs?: number;
    toMs?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.storeId) q.set('storeId', params.storeId);
    if (params?.period) q.set('period', params.period);
    if (params?.fromMs !== undefined) q.set('fromMs', String(params.fromMs));
    if (params?.toMs !== undefined) q.set('toMs', String(params.toMs));
    const qs = q.toString();
    return apiJson<FinancialReportSnapshot>(`/api/business/reports/financial${qs ? `?${qs}` : ''}`);
  },
  upsertBusinessPromotion: (input: {
    id?: string;
    storeId: string;
    code: string;
    name: string;
    type: PromotionType;
    value: number;
    minPurchase?: number;
    maxDiscount?: number;
    targetSegment?: CustomerSegment | 'ALL';
    usageLimit?: number;
    active?: boolean;
  }) =>
    apiJson<{ promotion: BusinessPromotion; snapshot: BusinessCenterSnapshot }>(
      '/api/business/promotions',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessPromotion: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/promotions/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  createBusinessCampaign: (input: {
    storeId: string;
    title: string;
    messageTemplate: string;
    targetSegment?: CustomerSegment | 'ALL';
    promotionCode?: string;
  }) =>
    apiJson<{ campaign: BusinessCampaign; snapshot: BusinessCenterSnapshot }>(
      '/api/business/campaigns',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  sendBusinessCampaign: (campaignId: string, confirm: boolean) =>
    apiJson<{ campaign: BusinessCampaign; snapshot: BusinessCenterSnapshot }>(
      `/api/business/campaigns/${encodeURIComponent(campaignId)}/send`,
      {
        method: 'POST',
        body: JSON.stringify({ confirm }),
      }
    ),
  upsertBusinessReseller: (input: {
    id?: string;
    storeId: string;
    name: string;
    businessName?: string;
    phone: string;
    tier?: ResellerTier;
    discountPercentOverride?: number;
    creditLimit?: number;
    active?: boolean;
    notes?: string;
  }) =>
    apiJson<{ reseller: BusinessReseller; snapshot: BusinessCenterSnapshot }>(
      '/api/business/resellers',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  updateWholesaleTiers: (tiers: WholesaleTierRule[]) =>
    apiJson<{ tiers: WholesaleTierRule[]; snapshot: BusinessCenterSnapshot }>(
      '/api/business/wholesale-tiers',
      {
        method: 'PUT',
        body: JSON.stringify({ tiers }),
      }
    ),
  queryBusinessAiAssistant: (input: {
    storeId?: string;
    question: string;
    useGemini?: boolean;
  }) =>
    apiJson<BusinessAiQueryResponse>('/api/business/ai/query', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  upsertBusinessStaff: (input: {
    id?: string;
    storeId: string;
    name: string;
    phone?: string;
    username?: string;
    role: BusinessRole;
    active?: boolean;
  }) =>
    apiJson<{ member: BusinessStaffMember; snapshot: BusinessCenterSnapshot }>(
      '/api/business/staff',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessStaff: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/staff/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  restoreBusinessBackup: (rawJson: string, mode: 'REPLACE' | 'MERGE' = 'REPLACE') =>
    apiJson<{ report: BackupRestoreReport; snapshot: BusinessCenterSnapshot }>(
      '/api/business/backup/restore',
      {
        method: 'POST',
        body: JSON.stringify({ rawJson, mode }),
      }
    ),
  getBusinessPrinters: (storeId?: string) =>
    apiJson<{
      printers: PrinterProfile[];
      jobs: PrintJobRecord[];
      recoveryWarnings: string[];
    }>(
      `/api/business/printers${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ''}`
    ),
  upsertBusinessPrinter: (input: {
    id?: string;
    storeId?: string;
    name: string;
    connectionType: PrinterConnectionType;
    bluetoothAddress?: string;
    bluetoothName?: string;
    tcpHost?: string;
    tcpPort?: number;
    isDefault?: boolean;
    enabled?: boolean;
    template?: Partial<PrinterTemplateConfig>;
  }) =>
    apiJson<{ printer: PrinterProfile; snapshot: BusinessCenterSnapshot }>(
      '/api/business/printers',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ),
  deleteBusinessPrinter: (id: string, storeId: string) =>
    apiJson<{ ok: boolean; snapshot: BusinessCenterSnapshot }>(
      `/api/business/printers/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`,
      { method: 'DELETE' }
    ),
  testBusinessPrinterConnection: (id: string, storeId?: string) =>
    apiJson<{
      ok: boolean;
      printer: PrinterProfile;
      latencyMs?: number;
      message: string;
      requiresNativeBridge?: boolean;
      snapshot: BusinessCenterSnapshot;
    }>(`/api/business/printers/${encodeURIComponent(id)}/test-connection`, {
      method: 'POST',
      body: JSON.stringify({ storeId }),
    }),
  testPrintBusinessPrinter: (id: string, storeId?: string) =>
    apiJson<{
      job: PrintJobRecord;
      printer: PrinterProfile;
      snapshot: BusinessCenterSnapshot;
    }>(`/api/business/printers/${encodeURIComponent(id)}/test-print`, {
      method: 'POST',
      body: JSON.stringify({ storeId }),
    }),
  previewBusinessInvoice: (input: {
    storeId?: string;
    orderIdOrCode: string;
    printerId?: string;
    paperSize?: PrinterPaperSize;
    isReprint?: boolean;
    templateOverride?: Partial<PrinterTemplateConfig>;
  }) =>
    apiJson<InvoiceRenderPayload>('/api/business/printers/preview', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  printBusinessReceipt: (input: {
    storeId?: string;
    printerId?: string;
    orderIdOrCode?: string;
    kind?: PrintJobKind;
    isReprint?: boolean;
    copies?: number;
  }) =>
    apiJson<{
      job: PrintJobRecord;
      printer: PrinterProfile;
      invoice?: InvoiceRenderPayload;
      snapshot: BusinessCenterSnapshot;
    }>('/api/business/printers/print', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  retryBusinessPrintJob: (jobId: string, storeId?: string) =>
    apiJson<{
      job: PrintJobRecord;
      printer: PrinterProfile;
      snapshot: BusinessCenterSnapshot;
    }>(`/api/business/printers/jobs/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
      body: JSON.stringify({ storeId }),
    }),
  ackBusinessPrintJob: (
    jobId: string,
    input: { storeId?: string; success: boolean; error?: string }
  ) =>
    apiJson<{
      job: PrintJobRecord;
      printer: PrinterProfile | null;
      snapshot: BusinessCenterSnapshot;
    }>(`/api/business/printers/jobs/${encodeURIComponent(jobId)}/ack`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Remote Control System (Cross-Network Tunnel & Pairing)
  getRemoteHealth: () =>
    apiJson<{
      ok: boolean;
      mode: RemoteTransportMode;
      enabled: boolean;
      tunnelState: string;
      connected: boolean;
      hostId: string;
      latencyMs?: number | null;
      remoteDashboardUrl?: string | null;
    }>('/api/remote/health', undefined, true),
  getRemoteControlStatus: () =>
    apiJson<RemoteControlStatusSnapshot>('/api/remote/status'),
  updateRemoteRelayConfig: (payload: {
    mode?: RemoteTransportMode;
    enabled?: boolean;
    relayUrl?: string;
    publicOriginUrl?: string;
    hostId?: string;
    hostLabel?: string;
    relaySecret?: string;
    regenerateRelaySecret?: boolean;
    autoReconnect?: boolean;
    e2eVerification?: boolean;
    allowLocalRelay?: boolean;
  }) =>
    apiJson<{ ok: boolean; status: RemoteControlStatusSnapshot }>(
      '/api/remote/relay/config',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  reconnectRemoteTunnel: () =>
    apiJson<{ ok: boolean; tunnel: RemoteTunnelStatusInfo }>(
      '/api/remote/relay/reconnect',
      { method: 'POST' }
    ),
  rotateRemoteHostCredentials: () =>
    apiJson<{
      ok: boolean;
      remoteProvisioned: boolean;
      message: string;
      status: RemoteControlStatusSnapshot;
    }>('/api/remote/auth/provision-rotate', { method: 'POST' }),
  listRemotePairings: () =>
    apiJson<{ pairings: RemotePairingChallengeInfo[] }>('/api/remote/pairings'),
  createRemotePairing: (payload?: {
    deviceLabel?: string;
    scope?: RemotePermissionScope;
    botId?: string;
    ttlMinutes?: number;
  }) =>
    apiJson<{
      ok: boolean;
      pairing: RemotePairingChallengeInfo;
      status: RemoteControlStatusSnapshot;
    }>('/api/remote/pairings', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
  claimRemotePairing: (payload: {
    pairingCode: string;
    deviceName?: string;
    ttlHours?: number;
  }) =>
    apiJson<{
      ok: boolean;
      token: string;
      device: TrustedRemoteDeviceInfo;
      pairing: RemotePairingChallengeInfo;
    }>(
      '/api/remote/pairings/claim',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    ),
  revokeRemotePairing: (pairingId: string) =>
    apiJson<{ ok: boolean; error?: string }>(
      `/api/remote/pairings/${encodeURIComponent(pairingId)}`,
      { method: 'DELETE' }
    ),
  revokeRemoteDevice: (deviceId: string) =>
    apiJson<{ ok: boolean; error?: string }>(
      `/api/remote/devices/${encodeURIComponent(deviceId)}`,
      { method: 'DELETE' }
    ),
  revokeAllRemoteDevices: () =>
    apiJson<{ ok: boolean; revokedCount: number }>(
      '/api/remote/devices/revoke-all',
      { method: 'POST' }
    ),
  rotateRemoteToken: (deviceId?: string) =>
    apiJson<{
      ok: boolean;
      token: string;
      device: TrustedRemoteDeviceInfo;
    }>('/api/remote/auth/rotate', {
      method: 'POST',
      body: JSON.stringify(deviceId ? { deviceId } : {}),
    }),
  getRemoteAudit: (limit = 80) =>
    apiJson<{ auditLogs: RemoteAuditEntry[] }>(
      `/api/remote/audit?limit=${encodeURIComponent(limit)}`
    ),
  getSystemOpsSummary: (requestInit?: { signal?: AbortSignal }) =>
    apiJson<SystemOpsSummarySnapshot>('/api/system/ops-summary', requestInit),
  recoverBotConnection: (botId?: string) =>
    apiJson<{
      ok: boolean;
      reconnectedBots: string[];
      tunnelStatus: RemoteTunnelStatusInfo | null;
      message: string;
    }>('/api/bot/recover-connection', {
      method: 'POST',
      body: JSON.stringify(botId ? { botId } : {}),
    }),
};
