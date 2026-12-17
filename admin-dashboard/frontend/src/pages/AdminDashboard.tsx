import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import {
  adminApi,
  type AdminProfile,
  type AdminStats,
  type AdminUsersPage,
} from "../api";

interface AdminDashboardProps {
  admin: AdminProfile;
  onLogout: () => Promise<void>;
}

export function AdminDashboard({ admin, onLogout }: AdminDashboardProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [usersPage, setUsersPage] = useState<AdminUsersPage | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextStats, nextUsers] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers(searchQuery, page, 10),
      ]);
      setStats(nextStats);
      setUsersPage(nextUsers);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load activity logs."
      );
    } finally {
      setLoading(false);
    }
  }, [searchQuery, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA]">
      <header className="border-b border-white/[0.07] bg-[#161513] px-6 py-4">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D9B68C]/15 border border-[#D9B68C]/30 text-[#D9B68C]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#F4F0EA]">
                Ditto3D Admin Activity Logs
              </h1>
              <p className="text-xs text-[#A8A298]">
                Signed in as <span className="text-[#F4F0EA]">{admin.username}</span> • Read-only Audit View
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#22201D] px-3.5 py-2 text-xs font-medium text-[#F4F0EA] hover:bg-[#2A2723] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A85A52]/35 bg-[#8E443D]/15 px-3.5 py-2 text-xs font-medium text-[#E6A49E] hover:bg-[#8E443D]/25 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-6">
        {error && (
          <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-4 py-3 text-sm text-[#E6A49E]">
            {error}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#A8A298]">Total Registered Users</p>
              <p className="mt-1 text-3xl font-semibold text-[#F4F0EA]">
                {stats ? stats.total_users.toLocaleString() : "—"}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D9B68C]/15 text-[#D9B68C]">
              <Users className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#A8A298]">Total Successful Sessions</p>
              <p className="mt-1 text-3xl font-semibold text-[#F4F0EA]">
                {stats ? stats.total_sessions.toLocaleString() : "—"}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4D6B49]/25 text-[#B2D3AC]">
              <Activity className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Search & Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] overflow-hidden">
          <div className="border-b border-white/[0.06] p-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#F4F0EA]">
              User Activity ({usersPage?.total ?? 0})
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search username or email..."
                className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-9 pr-3 py-2 text-xs text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
              />
            </div>
          </div>

          {loading && !usersPage ? (
            <div className="p-12 text-center text-sm text-[#A8A298] flex flex-col items-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-[#D9B68C]" />
              Loading user activity...
            </div>
          ) : usersPage && usersPage.items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#161513] text-[#A8A298] uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Username</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Registered</th>
                    <th className="px-4 py-3 font-medium">Sessions</th>
                    <th className="px-4 py-3 font-medium">Last Login</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {usersPage.items.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 font-medium text-[#F4F0EA]">
                        {u.username}
                      </td>
                      <td className="px-4 py-3.5 text-[#C8C0B4]">{u.email}</td>
                      <td className="px-4 py-3.5 text-[#A8A298]">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#F4F0EA]">
                        {u.session_count}
                      </td>
                      <td className="px-4 py-3.5 text-[#A8A298]">
                        {u.last_login_at
                          ? new Date(u.last_login_at).toLocaleString()
                          : "Never"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            u.is_active
                              ? "bg-[#4D6B49]/25 text-[#B2D3AC]"
                              : "bg-[#8E443D]/25 text-[#E6A49E]"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-sm text-[#A8A298]">
              {searchQuery
                ? "No users match your search."
                : "No registered users yet."}
            </div>
          )}

          {usersPage && usersPage.total_pages > 1 && (
            <div className="border-t border-white/[0.06] px-4 py-3 flex items-center justify-between text-xs text-[#A8A298]">
              <span>
                Page {usersPage.page} of {usersPage.total_pages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#24211E] px-2.5 py-1.5 text-[#F4F0EA] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= usersPage.total_pages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#24211E] px-2.5 py-1.5 text-[#F4F0EA] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
