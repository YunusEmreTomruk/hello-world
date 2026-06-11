import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { cookies } from 'next/headers';
import { Toaster } from 'sonner';
import { Providers } from '@/components/shared/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'NEXOMAT', template: '%s · NEXOMAT' },
  description: 'Operator control plane for AI-powered smart coolers',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#0b1220',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  // Dark mode is the default; light is an opt-in per-user preference.
  const theme = cookies().get('theme')?.value === 'light' ? '' : 'dark';

  return (
    <html lang={locale} className={theme} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider messages={messages}>
          <Providers>
            {children}
            <Toaster richColors closeButton position="bottom-right" duration={4000} />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
