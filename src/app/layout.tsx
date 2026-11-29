import type { Metadata } from 'next';
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  Inter,
  IBM_Plex_Mono,
} from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth/context';

const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CHANAKYA — The Autonomous Negotiation Council',
  description:
    'Negotiation, governed by intelligence. Seven Minds. One Verified Deal. Autonomous seven-agent negotiation platform with independent policy verification.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${cormorantGaramond.variable} ${jakarta.variable} ${inter.variable} ${ibmPlexMono.variable}`}
      data-theme="dark"
      data-animation="full"
    >
      <body className="bg-obsidian text-ivory font-body antialiased selection:bg-gold/30 selection:text-ivory">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
