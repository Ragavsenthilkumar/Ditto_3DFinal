import { useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Shield, User } from "lucide-react";
import { adminApi, type AdminProfile } from "../api";

interface AdminLoginProps {
  onSuccess: (profile: AdminProfile) => void;
}

export function AdminLogin({ onSuccess }: AdminLoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!username.trim() || !password) {
      setError("Please enter both administrator username and password.");
      return;
    }

    setSubmitting(true);
    try {
      const profile = await adminApi.login(username.trim(), password);
      onSuccess(profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121110] text-[#F4F0EA] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#1A1816] p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D9B68C]/15 border border-[#D9B68C]/30 text-[#D9B68C]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#F4F0EA]">
              Ditto3D Admin Logs
            </h1>
            <p className="text-xs text-[#A8A298]">
              Independent Administrator Sign In
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-3.5 py-3 text-xs text-[#E6A49E]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-user"
              className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
            >
              Administrator Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
              <input
                id="admin-user"
                type="text"
                value={username}
                disabled={submitting}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-4 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-pass"
              className="block text-xs font-medium text-[#C8C0B4] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E877D]" />
              <input
                id="admin-pass"
                type={showPassword ? "text" : "password"}
                value={password}
                disabled={submitting}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/[0.09] bg-[#141311] pl-10 pr-11 py-3 text-sm text-[#F4F0EA] placeholder:text-[#6B655D] focus:border-[#D9B68C]/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8E877D] hover:text-[#F4F0EA] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D9B68C] py-3 text-sm font-semibold text-[#181614] hover:bg-[#E2C29B] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              "Sign In to Admin Logs"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
