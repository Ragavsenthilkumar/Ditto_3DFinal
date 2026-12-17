import type {
  AuthSessionResponse,
  AuthUser,
  BatchGenerationResponse,
  GenerationJobResponse,
  GenerationOptions,
  HealthResponse,
  HistoryListResponse,
  UploadResponse,
} from "../types/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const CSRF_COOKIE_NAME = "ditto3d_csrf";
let memoryCsrfToken = "";

function getCsrfToken(): string {
  if (memoryCsrfToken) return memoryCsrfToken;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${CSRF_COOKIE_NAME}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers || {});
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  try {
    return await fetch(input, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      "We couldn't connect to the server. Please try again.",
      0
    );
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (import.meta.env.PROD && !API_BASE && (res.status === 404 || res.status === 405)) {
      throw new ApiError(
        "Backend API is not connected. Set VITE_API_BASE_URL in Vercel to your deployed FastAPI server URL.",
        res.status
      );
    }
    let message =
      res.status >= 500
        ? "Something went wrong on the server. Please try again."
        : `Request failed (${res.status})`;
    let hasJsonDetail = false;
    try {
      const data = await res.json();
      if (data?.detail) {
        hasJsonDetail = true;
        message =
          typeof data.detail === "string"
            ? data.detail
            : Array.isArray(data.detail) && data.detail[0]?.msg
            ? String(data.detail[0].msg)
            : message;
      }
    } catch {
      // ignore non-json error body
    }
    if (!hasJsonDetail && res.status >= 500) {
      message = import.meta.env.DEV
        ? "Cannot connect to the Ditto3D backend server on port 8000. Please start the backend (run `python start.py`) and try again."
        : "The Ditto3D server is temporarily unreachable. Please try again in a moment.";
    }
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  resolveUrl(path: string | null | undefined): string {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${API_BASE}${path}`;
  },

  auth: {
    async register(
      username: string,
      email: string,
      password: string,
      acceptTerms = true,
      rememberMe = true
    ): Promise<AuthSessionResponse> {
      const res = await requestFetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          email,
          password,
          accept_terms: acceptTerms,
          remember_me: rememberMe,
        }),
      });
      const data = await handleJson<AuthSessionResponse>(res);
      if (data.csrf_token) memoryCsrfToken = data.csrf_token;
      return data;
    },

    async login(
      email: string,
      password: string,
      rememberMe = true
    ): Promise<AuthSessionResponse> {
      const res = await requestFetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember_me: rememberMe }),
      });
      const data = await handleJson<AuthSessionResponse>(res);
      if (data.csrf_token) memoryCsrfToken = data.csrf_token;
      return data;
    },

    async logout(): Promise<{ message: string }> {
      const res = await requestFetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
      });
      memoryCsrfToken = "";
      return handleJson<{ message: string }>(res);
    },

    async me(): Promise<AuthUser> {
      const res = await requestFetch(`${API_BASE}/api/auth/me`);
      const user = await handleJson<AuthUser>(res);
      if (user.csrf_token) memoryCsrfToken = user.csrf_token;
      return user;
    },

    async refresh(): Promise<AuthSessionResponse> {
      const res = await requestFetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
      });
      const data = await handleJson<AuthSessionResponse>(res);
      if (data.csrf_token) memoryCsrfToken = data.csrf_token;
      return data;
    },
  },

  async getHealth(): Promise<HealthResponse> {
    const res = await requestFetch(`${API_BASE}/api/health`);
    return handleJson<HealthResponse>(res);
  },

  async uploadImage(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await requestFetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: formData,
    });
    return handleJson<UploadResponse>(res);
  },

  async startGeneration(
    uploadId: string,
    options: GenerationOptions
  ): Promise<GenerationJobResponse> {
    const res = await requestFetch(`${API_BASE}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_id: uploadId,
        ...options,
      }),
    });
    return handleJson<GenerationJobResponse>(res);
  },

  async getJobStatus(jobId: string): Promise<GenerationJobResponse> {
    const res = await requestFetch(`${API_BASE}/api/generate/${jobId}/status`);
    return handleJson<GenerationJobResponse>(res);
  },

  async getJobResult(jobId: string): Promise<GenerationJobResponse> {
    const res = await requestFetch(`${API_BASE}/api/generate/${jobId}/result`);
    return handleJson<GenerationJobResponse>(res);
  },

  async startBatchGeneration(
    uploadIds: string[],
    options: Omit<GenerationOptions, "model_name">
  ): Promise<BatchGenerationResponse> {
    const res = await requestFetch(`${API_BASE}/api/generate/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_ids: uploadIds,
        ...options,
      }),
    });
    return handleJson<BatchGenerationResponse>(res);
  },

  async getBatchStatus(batchId: string): Promise<BatchGenerationResponse> {
    const res = await requestFetch(`${API_BASE}/api/generate/batch/${batchId}/status`);
    return handleJson<BatchGenerationResponse>(res);
  },

  async getHistory(): Promise<HistoryListResponse> {
    const res = await requestFetch(`${API_BASE}/api/history`);
    return handleJson<HistoryListResponse>(res);
  },

  async deleteHistoryItem(jobId: string): Promise<{ deleted: boolean; job_id: string }> {
    const res = await requestFetch(`${API_BASE}/api/history/${jobId}`, {
      method: "DELETE",
    });
    return handleJson<{ deleted: boolean; job_id: string }>(res);
  },
};
