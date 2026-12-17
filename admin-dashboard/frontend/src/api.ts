export interface AdminProfile {
  username: string;
}

export interface AdminStats {
  total_users: number;
  total_sessions: number;
  active_users: number;
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  created_at: string;
  session_count: number;
  last_login_at: string | null;
  is_active: boolean;
}

export interface AdminUsersPage {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: AdminUserItem[];
}

const API_BASE = import.meta.env.VITE_ADMIN_API_BASE_URL ?? "";
const ADMIN_CSRF_COOKIE = "ditto3d_admin_csrf";

function getAdminCsrf(): string {
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${ADMIN_CSRF_COOKIE}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}

async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers || {});
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getAdminCsrf();
    if (csrf && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", csrf);
    }
  }
  try {
    return await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("We couldn't connect to the admin server. Please try again.");
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail && typeof data.detail === "string") {
        message = data.detail;
      }
    } catch {
      // ignore non-json
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const adminApi = {
  async login(username: string, password: string): Promise<AdminProfile> {
    const res = await adminFetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    return parseJson<AdminProfile>(res);
  },

  async logout(): Promise<void> {
    const res = await adminFetch("/api/admin/auth/logout", {
      method: "POST",
    });
    if (!res.ok) {
      throw new Error("Failed to log out.");
    }
  },

  async me(): Promise<AdminProfile> {
    const res = await adminFetch("/api/admin/auth/me");
    return parseJson<AdminProfile>(res);
  },

  async getStats(): Promise<AdminStats> {
    const res = await adminFetch("/api/admin/stats");
    return parseJson<AdminStats>(res);
  },

  async getUsers(
    search: string,
    page: number,
    pageSize = 10
  ): Promise<AdminUsersPage> {
    const params = new URLSearchParams({
      search,
      page: String(page),
      page_size: String(pageSize),
    });
    const res = await adminFetch(`/api/admin/users?${params.toString()}`);
    return parseJson<AdminUsersPage>(res);
  },
};
