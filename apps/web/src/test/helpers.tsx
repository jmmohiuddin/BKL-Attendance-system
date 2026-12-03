import type { ReactElement, ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import type { Locale, Me } from '@bkl/contracts';
import { permissionsForRoles, type Role } from '@bkl/contracts';
import { configureClientForTests } from '../shared/api/client.ts';
import { I18nProvider } from '../shared/i18n/index.ts';
import { ToastProvider } from '../shared/ui/index.ts';

export function Providers({ children, locale = 'en' }: { children: ReactNode; locale?: Locale }) {
  return (
    <I18nProvider initial={locale}>
      <ToastProvider>{children}</ToastProvider>
    </I18nProvider>
  );
}

export function renderUi(
  ui: ReactElement,
  { locale = 'en', ...options }: RenderOptions & { locale?: Locale } = {},
) {
  return render(ui, {
    wrapper: ({ children }) => <Providers locale={locale}>{children}</Providers>,
    ...options,
  });
}

export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export function problemResponse(
  slug: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): Response {
  return new Response(
    JSON.stringify({
      type: `https://bkl.example/problems/${slug}`,
      title: slug,
      status,
      request_id: 'req-123',
      ...extra,
    }),
    { status, headers: { 'Content-Type': 'application/problem+json', ...headers } },
  );
}

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
  credentials: RequestCredentials | undefined;
}

type Handler = (req: RecordedRequest) => Response | Promise<Response>;

/**
 * Install a fake fetch for the API client. Handlers are keyed 'METHOD /path' (path without query);
 * a handler may be an array consumed in order (last one repeats).
 */
export function mockApi(handlers: Record<string, Handler | Handler[]>) {
  const calls: RecordedRequest[] = [];
  const counters = new Map<string, number>();
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    let body: unknown = init?.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        // keep raw
      }
    }
    const req: RecordedRequest = { method, url, headers, body, credentials: init?.credentials };
    calls.push(req);
    const path = url.split('?')[0] ?? url;
    const key = `${method} ${path}`;
    const entry = handlers[key];
    if (!entry) return problemResponse('not-found', 404);
    if (Array.isArray(entry)) {
      const n = counters.get(key) ?? 0;
      counters.set(key, n + 1);
      const h = entry[Math.min(n, entry.length - 1)];
      if (!h) return problemResponse('not-found', 404);
      return h(req);
    }
    return entry(req);
  }) as typeof fetch;
  const restore = configureClientForTests({
    fetchImpl,
    sleep: async () => undefined,
    random: () => 0.5,
  });
  return { calls, restore };
}

export function makeMe(overrides: Partial<Me> & { roleList?: Role[] } = {}): Me {
  const { roleList = ['center_staff'], ...rest } = overrides;
  const centerId = '0190a000-0000-7000-8000-000000000001';
  return {
    user_id: '0190a000-0000-7000-8000-0000000000aa',
    login: 'rahima',
    display_name: 'Rahima Khatun',
    locale: 'en',
    roles: roleList.map((role) => ({
      role,
      center_id: role === 'center_staff' || role === 'center_lead' ? centerId : null,
    })),
    centers: [
      { center_id: centerId, center_code: 'DHK-01', name: 'Dhanmondi', time_zone: 'Asia/Dhaka' },
    ],
    all_centers: false,
    permissions: permissionsForRoles(roleList),
    mfa_enrolled: false,
    mfa_required: false,
    mfa_state: 'not_required',
    must_change_password: false,
    csrf_token: 'csrf-abc',
    session_expires_at: new Date(Date.now() + 12 * 3600_000).toISOString(),
    idle_timeout_s: 900,
    break_glass: null,
    ...rest,
  };
}

/** Minimal EventSource double for live-stream tests. */
export class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readyState = 0;
  url: string;
  onopen: ((ev: Event) => unknown) | null = null;
  onerror: ((ev: Event) => unknown) | null = null;
  closed = false;
  private listeners = new Map<string, ((ev: MessageEvent<string>) => void)[]>();
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  addEventListener(type: string, listener: (ev: MessageEvent<string>) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  close(): void {
    this.closed = true;
    this.readyState = 2;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }
  fail(): void {
    this.onerror?.(new Event('error'));
  }
  emit(type: string, data: unknown, id?: string): void {
    const ev = new MessageEvent<string>(type, {
      data: JSON.stringify(data),
      lastEventId: id ?? '',
    });
    for (const l of this.listeners.get(type) ?? []) l(ev);
  }
  static reset(): void {
    FakeEventSource.instances = [];
  }
  static latest(): FakeEventSource {
    const last = FakeEventSource.instances[FakeEventSource.instances.length - 1];
    if (!last) throw new Error('No EventSource created');
    return last;
  }
}
