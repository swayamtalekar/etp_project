import type {
  AnalysisResult,
  AnalyticsOverview,
  AuditLog,
  Business,
  ChatMessage,
  Conversation,
  StaffMember,
  UrgencyRule,
} from '../types';

const TOKEN_KEY = 'echosense_auth_token';

// In-memory token prevents silent auth loss when third-party iframes restrict storage.
let memoryToken = '';
let useQueryTokenFallback = false;

export function getStoredToken(): string {
  if (memoryToken) return memoryToken;
  try {
    const ls = localStorage.getItem(TOKEN_KEY);
    if (ls) {
      memoryToken = ls;
      return ls;
    }
  } catch {
    // ignore storage errors in restricted sandboxes
  }
  try {
    const ss = sessionStorage.getItem(TOKEN_KEY);
    if (ss) {
      memoryToken = ss;
      return ss;
    }
  } catch {
    // ignore
  }
  return '';
}

export function setStoredToken(token: string): void {
  memoryToken = token || '';
  if (!token) useQueryTokenFallback = false;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

function appendTokenQuery(path: string, token: string): string {
  if (!token || /[?&]token=/.test(path)) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}token=${encodeURIComponent(token)}`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    if (!headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (!headers['X-EchoSense-Token']) {
      headers['X-EchoSense-Token'] = token;
    }
  }

  const targetUrl =
    token && useQueryTokenFallback ? appendTokenQuery(path, token) : path;

  let res = await fetch(targetUrl, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  // Fallback for preview reverse proxies that strip both Authorization & custom headers
  if (
    res.status === 401 &&
    token &&
    !useQueryTokenFallback &&
    !path.startsWith('/api/auth/login') &&
    !path.startsWith('/api/auth/register')
  ) {
    const retryRes = await fetch(appendTokenQuery(path, token), {
      ...options,
      headers,
      credentials: 'same-origin',
    });
    if (retryRes.ok) {
      useQueryTokenFallback = true;
      res = retryRes;
    }
  }

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Public
  listPublicBusinesses: () => request<Business[]>('/api/businesses/public'),

  analyzePreview: (text: string, business_id?: number) =>
    request<AnalysisResult>('/api/analyze/preview', {
      method: 'POST',
      body: JSON.stringify({ text, business_id }),
    }),

  // Auth
  register: (payload: {
    business_name: string;
    industry: string;
    website_url: string;
    owner_name: string;
    email: string;
    password: string;
    bot_name?: string;
    bot_greeting?: string;
    accent_color?: string;
  }) =>
    request<{ token: string; business: Business; staff: StaffMember[] }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; business: Business; staff: StaffMember[] }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  demoLogin: (slug: string) =>
    request<{ token: string; business: Business; staff: StaffMember[] }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ slug }),
    }),

  me: () => request<{ business: Business; staff: StaffMember[] }>('/api/auth/me'),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Widget
  getWidgetConfig: (key: string) =>
    request<{
      business_id: number;
      business_name: string;
      slug: string;
      bot_name: string;
      bot_subtitle: string;
      bot_greeting: string;
      accent_color: string;
      widget_position: 'bottom-right' | 'bottom-left';
      placeholder_text: string;
      collect_order_id: boolean;
      auto_followup: boolean;
    }>(`/api/widget/config?key=${encodeURIComponent(key)}`),

  getWidgetSession: (sessionId: string, key: string) =>
    request<{
      conversation: {
        id: number;
        ticket_code: string;
        status: string;
        priority: string;
        category: string;
        human_verified: boolean;
      } | null;
      messages: ChatMessage[];
    }>(`/api/widget/session/${encodeURIComponent(sessionId)}?key=${encodeURIComponent(key)}`),

  sendWidgetMessage: (payload: {
    business_key: string;
    session_id: string;
    message: string;
    customer_name?: string;
    customer_email?: string;
    channel?: string;
  }) =>
    request<{
      is_new: boolean;
      conversation: Conversation;
      messages: ChatMessage[];
      analysis: AnalysisResult;
      bot_reply: string;
    }>('/api/widget/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Authenticated business settings
  updateSettings: (payload: Partial<Business>) =>
    request<{ business: Business }>('/api/business/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  regenerateApiKey: () =>
    request<{ business: Business }>('/api/business/regenerate-key', {
      method: 'POST',
    }),

  // Rules
  listRules: () => request<UrgencyRule[]>('/api/rules'),

  createRule: (payload: {
    name: string;
    description: string;
    rule_type: UrgencyRule['rule_type'];
    threshold_value: number | null;
    keywords: string[];
    target_priority: 'Medium' | 'High' | 'Critical';
    enabled: boolean;
  }) =>
    request<UrgencyRule>('/api/rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRule: (id: number, payload: Partial<UrgencyRule>) =>
    request<UrgencyRule>(`/api/rules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteRule: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/rules/${id}`, {
      method: 'DELETE',
    }),

  // Conversations
  listConversations: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== 'All')
    ).toString();
    return request<{ items: Conversation[]; count: number; total_all: number }>(
      `/api/conversations${qs ? `?${qs}` : ''}`
    );
  },

  getConversation: (id: number) =>
    request<{ conversation: Conversation; messages: ChatMessage[]; audit_logs: AuditLog[] }>(
      `/api/conversations/${id}`
    ),

  reviewConversation: (
    id: number,
    payload: {
      category?: string;
      sentiment?: string;
      priority?: string;
      status?: string;
      assignee?: string;
      internal_notes?: string;
      resolution_notes?: string;
      human_verified?: boolean;
      override_reason?: string;
      actor_name?: string;
    }
  ) =>
    request<{ conversation: Conversation; messages: ChatMessage[]; audit_logs: AuditLog[] }>(
      `/api/conversations/${id}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  replyConversation: (
    id: number,
    payload: { content: string; sender_name?: string; update_status?: string }
  ) =>
    request<{ conversation: Conversation; messages: ChatMessage[]; audit_logs: AuditLog[] }>(
      `/api/conversations/${id}/reply`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteConversation: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    }),

  // Analytics
  getAnalyticsOverview: () => request<AnalyticsOverview>('/api/analytics/overview'),

  exportCsvUrl: () => `/api/conversations/export/csv?token=${encodeURIComponent(getStoredToken())}`,
};
