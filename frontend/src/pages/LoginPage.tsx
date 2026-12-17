import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import { DittoLogo } from '../components/DittoLogo'
import { WaveBackground } from '../components/WaveBackground'

interface LoginPageProps {
  onEnterLocalStudio: (redirectPath: string) => void
}

export const LoginPage: React.FC<LoginPageProps> = ({ onEnterLocalStudio }) => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirectTarget = searchParams.get('redirect') || '/studio'

  const [mode, setMode] = useState<'signin' | 'create' | 'forgot'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authUnavailableNotice, setAuthUnavailableNotice] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Backend does not implement authentication endpoints; never simulate fake login.
    if (mode === 'forgot') {
      setAuthUnavailableNotice(
        'Password reset is not available yet because user accounts are not connected on this server.'
      )
      return
    }
    if (mode === 'create') {
      setAuthUnavailableNotice(
        'Account registration is not available yet because user accounts are not connected on this server.'
      )
      return
    }
    setAuthUnavailableNotice(
      'Account sign-in is not yet connected on this server. You can continue directly in Local Studio Mode below.'
    )
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#0B0907] px-4 py-12 text-[#F5EBDD]">
      <WaveBackground />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EBDD]/75 transition hover:text-[#F4D9A0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="glass-espresso rounded-[28px] p-7 sm:p-9">
          <div className="flex flex-col items-center text-center">
            <DittoLogo size="lg" />
            <h1 className="mt-6 font-display text-3xl font-semibold text-[#FFF8ED]">
              {mode === 'signin'
                ? 'Welcome Back'
                : mode === 'create'
                  ? 'Create Account'
                  : 'Reset Password'}
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#F5EBDD]/85"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-4 py-2.5 text-sm text-[#FFF8ED] placeholder-[#F5EBDD]/35 outline-none transition focus:border-[#F4D9A0]/60"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#F5EBDD]/85"
                  >
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot')
                        setAuthUnavailableNotice(null)
                      }}
                      className="text-xs font-medium text-[#F4D9A0] transition hover:text-[#FFF8ED]"
                    >
                      Forgot Password
                    </button>
                  )}
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-4 py-2.5 text-sm text-[#FFF8ED] placeholder-[#F5EBDD]/35 outline-none transition focus:border-[#F4D9A0]/60"
                />
              </div>
            )}

            <button
              type="submit"
              className="btn-champagne mt-2 w-full rounded-full py-3 text-sm font-semibold"
            >
              {mode === 'signin'
                ? 'Sign In'
                : mode === 'create'
                  ? 'Create Account'
                  : 'Send Reset Link'}
            </button>
          </form>

          {authUnavailableNotice && (
            <div className="mt-5 rounded-2xl border border-[#C8792C]/40 bg-[#21170F]/90 p-4 text-left">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F4D9A0]" />
                <div className="text-xs leading-relaxed text-[#F5EBDD]/90">
                  <p>{authUnavailableNotice}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onEnterLocalStudio(redirectTarget)
                      navigate(redirectTarget, { replace: true })
                    }}
                    className="btn-outline-gold mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#F4D9A0]"
                  >
                    <span>Continue in Local Studio Mode</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-[#F4D9A0]/15 pt-5 text-center text-xs text-[#F5EBDD]/75">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('create')
                  setAuthUnavailableNotice(null)
                }}
                className="font-medium text-[#F4D9A0] transition hover:text-[#FFF8ED]"
              >
                Create Account
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setAuthUnavailableNotice(null)
                }}
                className="font-medium text-[#F4D9A0] transition hover:text-[#FFF8ED]"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
