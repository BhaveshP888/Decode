'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Flask, ArrowLeft } from '@phosphor-icons/react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  )
}

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleGoogleLogin = async () => {
    setLoading(true)
    setError('')

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-[#080a09] bg-assay-grid p-4 font-sans text-[#f4f1ea]">
      <Link
        href="/landing"
        className="absolute top-6 left-6 inline-flex items-center gap-1.5 rounded-xl border border-[#f4f1ea]/[0.08] bg-[#101311] hover:bg-[#161b18] px-3.5 h-10 text-xs font-medium text-[#9ca39b] hover:text-[#f4f1ea] transition-colors"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Overview</span>
      </Link>

      <Card className="relative w-full max-w-md rounded-2xl bg-[#101311] border border-[#f4f1ea]/10 text-[#f4f1ea] shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)]">
        <CardHeader className="space-y-4 pb-2 text-center">
          <div className="flex items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center overflow-hidden">
              <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover rounded-md" />
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#161b18] border border-[#f4f1ea]/[0.08] flex items-center justify-center text-emerald-400">
              <Flask size={20} weight="duotone" aria-hidden="true" />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400 block">
              Decode Assay Lab // Sign In
            </span>
            <CardTitle className="font-serif text-4xl font-normal tracking-tight text-[#f4f1ea]">
              Enter the <span className="italic text-emerald-400">Specimen Lab.</span>
            </CardTitle>
            <CardDescription className="text-sm text-[#9ca39b]">
              Sync your allergen guards, scan archive, and toxicology consultations.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="pt-5 space-y-4">
          {error && (
            <p
              role="alert"
              className="text-xs sm:text-sm text-rose-300 text-center bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-2.5"
            >
              {error}
            </p>
          )}

          <Button
            id="google-login-btn"
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            variant="outline"
            className="w-full h-12 rounded-xl border-[#f4f1ea]/15 bg-[#f4f1ea] hover:bg-white text-[#080a09] font-semibold gap-3 transition-all cursor-pointer"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            <span>{loading ? 'Redirecting…' : 'Continue with Google'}</span>
          </Button>

          <p className="text-center font-mono text-[10px] uppercase tracking-wider text-[#6b736b] pt-1">
            Private profile · Encrypted session
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
