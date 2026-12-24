'use client'

import { useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'

function ForgotPasswordForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setStatus(null)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Unable to process password reset request.')
      }
      setStatus({
        type: 'success',
        message:
          data.message ||
          'If an account exists for this email, password reset instructions have been sent.',
      })
    } catch (err: unknown) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong.' })
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus(null)
    if (newPassword.length < 8) {
      setStatus({ type: 'error', message: 'Password must be at least 8 characters long.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: 'error', message: 'Passwords do not match.' })
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Invalid or expired reset link.')
      }
      setStatus({
        type: 'success',
        message: 'Your password has been updated. You can now sign in with your new password.',
      })
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Failed to reset password.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-white flex flex-col items-center justify-center p-6 text-neutral-900">
      <div className="w-full max-w-[400px] border border-neutral-200 rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="mb-6 text-center">
          <Link href="/" className="text-base font-bold tracking-tight text-neutral-900 hover:text-neutral-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 rounded">
            EKORA BAZAAR
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            {token ? 'Set New Password' : 'Reset Password'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            {token
              ? 'Choose a strong password with at least 8 characters.'
              : 'Enter your registered email address to receive a password reset link.'}
          </p>
        </div>

        {status && (
          <div
            role={status.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mb-4 rounded-2xl p-3 text-xs border ${
              status.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {status.message}
          </div>
        )}

        {token ? (
          <form onSubmit={handleConfirmReset} className="flex flex-col gap-3">
            <div>
              <label htmlFor="new-password" className="block text-xs sm:text-sm font-medium text-neutral-800 mb-1">
                New Password
              </label>
              <input
                id="new-password"
                name="newPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full min-h-[46px] rounded-full border border-neutral-300 px-4 py-2.5 text-base sm:text-sm focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-xs sm:text-sm font-medium text-neutral-800 mb-1">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full min-h-[46px] rounded-full border border-neutral-300 px-4 py-2.5 text-base sm:text-sm focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full min-h-[46px] rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            >
              {loading ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRequestReset} className="flex flex-col gap-3">
            <div>
              <label htmlFor="reset-email" className="block text-xs sm:text-sm font-medium text-neutral-800 mb-1">
                Email Address
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="w-full min-h-[46px] rounded-full border border-neutral-300 px-4 py-2.5 text-base sm:text-sm focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full min-h-[46px] rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            >
              {loading ? 'Sending Reset Link...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <div className="mt-5 text-center text-xs sm:text-sm text-neutral-600">
          <Link href="/login" className="font-semibold text-neutral-900 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-white flex items-center justify-center text-sm text-neutral-500">Loading...</div>}>
      <ForgotPasswordForm />
    </Suspense>
  )
}
