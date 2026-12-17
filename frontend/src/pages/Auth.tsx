import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { SilkBackdrop } from "../components/SilkBackdrop";
import { StudioLogo } from "../components/StudioLogo";
import { TiltCard } from "../components/TiltCard";
import type { AuthUser } from "../types/api";

interface AuthProps {
  initialView?: "login" | "signup";
  onLogin: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<AuthUser>;
  onRegister: (
    username: string,
    email: string,
    password: string,
    acceptTerms?: boolean,
    rememberMe?: boolean
  ) => Promise<AuthUser>;
}

interface RedirectLocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
  valid: boolean;
} {
  if (!password) {
    return { score: 0, label: "", colorClass: "bg-white/10", valid: false };
  }
  const hasLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumOrSym = /[\d\W_]/.test(password);
  const score = [hasLen, hasUpper, hasLower, hasNumOrSym].filter(Boolean).length;

  if (score <= 1) {
    return { score, label: "Weak", colorClass: "bg-[#D97C73]", valid: false };
  }
  if (score === 2) {
    return { score, label: "Fair", colorClass: "bg-[#C8792C]", valid: false };
  }
  if (score === 3) {
    return { score, label: "Good", colorClass: "bg-[#B98245]", valid: false };
  }
  return { score, label: "Strong", colorClass: "bg-[#F4D9A0]", valid: true };
}

export function getAuthRedirectTarget(state: unknown): string {
  const from = (state as RedirectLocationState | null)?.from;
  if (
    from?.pathname &&
    from.pathname !== "/login" &&
    from.pathname !== "/register"
  ) {
    return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
  }
  return "/dashboard";
}

export function Auth({
  initialView = "login",
  onLogin,
  onRegister,
}: AuthProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = getAuthRedirectTarget(location.state);

  const [view, setView] = useState<"login" | "signup">(initialView);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setView(initialView);
    setError(null);
  }, [initialView]);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await onLogin(cleanEmail, password, rememberMe);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sign in failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!strength.valid) {
      setError(
        "Password must be 8+ characters with uppercase, lowercase, and a number or symbol."
      );
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptTerms) {
      setError("Please accept the Terms of Service and Privacy Policy.");
      return;
    }

    setSubmitting(true);
    try {
      await onRegister(cleanName, cleanEmail, password, acceptTerms, rememberMe);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create your account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#F4D9A0]/18 bg-[#0B0907]/80 pl-10 pr-4 py-3 text-sm text-[#FFF8ED] placeholder:text-[#F5EBDD]/35 focus:border-[#F4D9A0]/60 focus:outline-none transition-colors";

  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EBDD] flex flex-col justify-between overflow-x-clip">
      <SilkBackdrop />

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8 py-6 flex items-center justify-between">
        <Link to="/" className="inline-flex">
          <StudioLogo size="sm" subtitle="3D Creation Studio" />
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full mocha-glass-subtle px-4 py-2 text-xs font-medium text-[#F5EBDD]/80 hover:text-[#FFF8ED] hover:border-[#F4D9A0]/40 transition-all"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#F4D9A0]" />
          Back to Home
        </Link>
      </header>

      {/* Centered Clean Email + Password Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px]">
          <TiltCard
            maxTilt={3.5}
            depthZ={12}
            className="rounded-3xl mocha-glass border border-[#F4D9A0]/24 p-7 sm:p-9 shadow-[0_32px_90px_rgba(0,0,0,0.82)] space-y-6"
          >
            <div className="text-center space-y-2">
              <div className="mx-auto flex justify-center pb-1">
                <StudioLogo size="md" showWordmark={false} />
              </div>
              <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#FFF8ED]">
                {view === "login" ? "Welcome Back" : "Create Studio Account"}
              </h1>
              <p className="text-xs sm:text-sm text-[#F5EBDD]/68 leading-relaxed">
                {view === "login"
                  ? "Sign in to open your private 3D workspace."
                  : "Create an account to turn your images into 3D models."}
              </p>
            </div>

            {error && (
              <div className="rounded-2xl border border-[#D97C73]/35 bg-[#D97C73]/10 px-4 py-3 text-xs text-[#F8D0CB] flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E5928A]" />
                <span>{error}</span>
              </div>
            )}

            {view === "login" ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputClass} pr-11`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#F5EBDD]/55 hover:text-[#FFF8ED] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#F5EBDD]/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#F4D9A0]"
                  />
                  Keep me signed in on this device
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-6 py-3.5 text-sm font-semibold text-[#0B0907] shadow-[0_10px_28px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In
                </button>

                <p className="text-center text-xs text-[#F5EBDD]/68 pt-2">
                  New to Ditto3D?{" "}
                  <Link
                    to="/register"
                    state={location.state}
                    className="font-semibold text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
                  >
                    Create Account
                  </Link>
                </p>
              </form>
            ) : (
              <form onSubmit={handleSignupSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="signup-name"
                      type="text"
                      autoComplete="name"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Your name"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-email"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className={`${inputClass} pr-11`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#F5EBDD]/55 hover:text-[#FFF8ED] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {password && (
                    <div className="pt-1 space-y-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((idx) => (
                          <div
                            key={idx}
                            className={`h-1 rounded-full transition-colors ${
                              strength.score >= idx
                                ? strength.colorClass
                                : "bg-white/10"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#F5EBDD]/60">
                        Strength:{" "}
                        <span className="text-[#FFF8ED] font-medium">
                          {strength.label}
                        </span>{" "}
                        (8+ chars, upper, lower, number or symbol)
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-confirm"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F4D9A0]/70" />
                    <input
                      id="signup-confirm"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#F5EBDD]/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded accent-[#F4D9A0]"
                  />
                  <span>
                    I agree to the{" "}
                    <Link to="/terms" className="text-[#F4D9A0] underline">
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" className="text-[#F4D9A0] underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-6 py-3.5 text-sm font-semibold text-[#0B0907] shadow-[0_10px_28px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Account
                </button>

                <p className="text-center text-xs text-[#F5EBDD]/68 pt-2">
                  Already have an account?{" "}
                  <Link
                    to="/login"
                    state={location.state}
                    className="font-semibold text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
                  >
                    Sign In
                  </Link>
                </p>
              </form>
            )}
          </TiltCard>
        </div>
      </main>

      <footer className="relative z-10 py-5 text-center text-xs text-[#F5EBDD]/45">
        Ditto3D Studio &bull; Private 3D Workspace
      </footer>
    </div>
  );
}
