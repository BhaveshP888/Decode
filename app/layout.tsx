import type { Metadata } from 'next'
import { Instrument_Serif, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import { ScanProvider } from '@/components/scan-provider'
import './globals.css'

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
})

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
  title: 'Decode — Biochemical Label Intelligence',
  description:
    'Clinical-grade ingredient toxicology, allergen conflict detection, and apothecary wellness clarity for packaged foods and medicines.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans antialiased bg-[#080a09] text-[#f4f1ea] selection:bg-emerald-500/25 selection:text-emerald-200 min-h-screen">
        <ScanProvider>{children}</ScanProvider>
      </body>
    </html>
  )
}
