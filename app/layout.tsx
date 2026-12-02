import type { Metadata } from 'next'
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import { ScanProvider } from '@/components/scan-provider'
import './globals.css'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Decode — Know What You Consume',
  description: 'AI-powered ingredient analysis for packaged foods and medicines. Understand what goes into your body.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased bg-[#0b0c0e] text-zinc-100 selection:bg-emerald-500/20 selection:text-emerald-300 min-h-screen">
        <ScanProvider>{children}</ScanProvider>
      </body>
    </html>
  )
}
