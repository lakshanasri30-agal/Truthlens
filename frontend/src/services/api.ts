import type {
  AnalyticsSummary,
  AuthResponse,
  DocumentDetail,
  DocumentItem,
  HealthStatus,
  User,
  VerificationReport,
  VerificationSummary,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'truthlens_token';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const payload = await response.json();
      if (typeof payload.detail === 'string') {
        message = payload.detail;
      } else if (payload.detail && typeof payload.detail === 'object') {
        message = payload.detail.message || JSON.stringify(payload.detail);
        code = payload.detail.code;
      } else if (payload.message) {
        message = payload.message;
      }
    } catch {
      // Fallback to HTTP status text
      message = response.statusText || message;
    }
    throw new ApiError(message, response.status, code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<User>('/api/auth/me'),

  updateProfile: (payload: { name?: string; current_password?: string; new_password?: string }) =>
    request<User>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const documentsApi = {
  list: () => request<DocumentItem[]>('/api/documents'),

  get: (id: number) => request<DocumentDetail>(`/api/documents/${id}`),

  delete: (id: number) =>
    request<void>(`/api/documents/${id}`, {
      method: 'DELETE',
    }),

  upload: (file: File, onProgress?: (percent: number) => void): Promise<DocumentItem> => {
    return new Promise((resolve, reject) => {
      const token = getStoredToken();
      const formData = new FormData();
      formData.append('file', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/documents/upload`);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data as DocumentItem);
          } else {
            const detail =
              typeof data.detail === 'string'
                ? data.detail
                : data.detail?.message || `Upload failed (${xhr.status})`;
            reject(new ApiError(detail, xhr.status));
          }
        } catch {
          reject(new ApiError(`Upload failed (${xhr.status})`, xhr.status));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error while uploading document.', 0));
      };

      xhr.send(formData);
    });
  },
};

export const verificationApi = {
  run: (payload: { text: string; document_ids: number[] }) =>
    request<VerificationReport>('/api/verification/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  list: () => request<VerificationSummary[]>('/api/verification'),

  get: (id: number) => request<VerificationReport>(`/api/verification/${id}`),

  delete: (id: number) =>
    request<void>(`/api/verification/${id}`, {
      method: 'DELETE',
    }),
};

export const analyticsApi = {
  summary: () => request<AnalyticsSummary>('/api/analytics/summary'),
};

export const healthApi = {
  check: () => request<HealthStatus>('/api/health'),
};
