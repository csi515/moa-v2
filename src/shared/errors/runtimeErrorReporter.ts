export type RuntimeErrorSource =
  | 'app_error_boundary'
  | 'plugin_error_boundary'
  | 'window_error'
  | 'unhandled_rejection';

export interface RuntimeErrorEvent {
  source: RuntimeErrorSource;
  message: string;
  name?: string;
  pluginName?: string;
  route?: string;
  stackPreview?: string;
  timestamp: string;
}

export interface ReportRuntimeErrorInput {
  source: RuntimeErrorSource;
  error: unknown;
  pluginName?: string;
  componentStack?: string | null;
}

const MAX_BUFFER_SIZE = 30;
const THROTTLE_MS = 5000;
const recentFingerprints = new Map<string, number>();

declare global {
  interface Window {
    __MOA_RUNTIME_ERRORS__?: RuntimeErrorEvent[];
    __MOA_RUNTIME_ERROR_HANDLERS_INSTALLED__?: boolean;
  }
}

function sanitizeMessage(raw: string): string {
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .slice(0, 400);
}

function extractErrorDetails(error: unknown): { name?: string; message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: sanitizeMessage(error.message || 'Unknown error'),
      stack: error.stack ? sanitizeMessage(error.stack).slice(0, 600) : undefined,
    };
  }
  if (typeof error === 'string') {
    return { message: sanitizeMessage(error) };
  }
  try {
    return { message: sanitizeMessage(JSON.stringify(error) ?? 'Unknown error') };
  } catch {
    return { message: 'Unknown non-serializable error' };
  }
}

export function getRecordedRuntimeErrors(): RuntimeErrorEvent[] {
  if (typeof window === 'undefined') return [];
  return window.__MOA_RUNTIME_ERRORS__ ?? [];
}

export function clearRecordedRuntimeErrors(): void {
  recentFingerprints.clear();
  if (typeof window !== 'undefined') {
    window.__MOA_RUNTIME_ERRORS__ = [];
  }
}

/**
 * 경량 런타임 에러 수집기.
 * - 동일 에러 폭주 방지(5초 throttle)
 * - 이메일/Bearer 토큰 마스킹
 * - 브라우저 ring buffer(__MOA_RUNTIME_ERRORS__) 기록 및 선택적 원격 비콘 전송
 */
export function reportRuntimeError(input: ReportRuntimeErrorInput): RuntimeErrorEvent | null {
  const details = extractErrorDetails(input.error);
  const fingerprint = `${input.source}:${input.pluginName ?? ''}:${details.message}`;
  const now = Date.now();
  const prev = recentFingerprints.get(fingerprint);
  if (prev !== undefined && now - prev < THROTTLE_MS) {
    return null;
  }
  recentFingerprints.set(fingerprint, now);

  const event: RuntimeErrorEvent = {
    source: input.source,
    message: details.message,
    ...(details.name ? { name: details.name } : {}),
    ...(input.pluginName ? { pluginName: input.pluginName } : {}),
    route: typeof window !== 'undefined' ? window.location.pathname : undefined,
    ...(details.stack || input.componentStack
      ? {
          stackPreview: sanitizeMessage(
            input.componentStack ? `${details.stack ?? ''}\n${input.componentStack}` : (details.stack ?? '')
          ).slice(0, 600),
        }
      : {}),
    timestamp: new Date(now).toISOString(),
  };

  if (typeof window !== 'undefined') {
    const buffer = window.__MOA_RUNTIME_ERRORS__ ?? [];
    buffer.push(event);
    if (buffer.length > MAX_BUFFER_SIZE) {
      buffer.splice(0, buffer.length - MAX_BUFFER_SIZE);
    }
    window.__MOA_RUNTIME_ERRORS__ = buffer;

    const endpoint = import.meta.env?.VITE_ERROR_REPORT_ENDPOINT as string | undefined;
    if (endpoint) {
      try {
        const body = JSON.stringify(event);
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
        } else if (typeof fetch === 'function') {
          void fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // telemetry failure must never crash the app
      }
    }
  }

  return event;
}

export function installGlobalRuntimeErrorHandlers(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (window.__MOA_RUNTIME_ERROR_HANDLERS_INSTALLED__) return () => {};

  const onError = (ev: ErrorEvent) => {
    reportRuntimeError({
      source: 'window_error',
      error: ev.error ?? ev.message,
    });
  };
  const onRejection = (ev: PromiseRejectionEvent) => {
    reportRuntimeError({
      source: 'unhandled_rejection',
      error: ev.reason,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  window.__MOA_RUNTIME_ERROR_HANDLERS_INSTALLED__ = true;

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    window.__MOA_RUNTIME_ERROR_HANDLERS_INSTALLED__ = false;
  };
}
