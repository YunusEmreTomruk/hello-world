import { useTranslations } from 'next-intl';
import { Snowflake } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-4">
      <Brand />
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}

function Brand() {
  const t = useTranslations('app');
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2">
        <Snowflake className="h-7 w-7 text-emerald-500" aria-hidden />
        <span className="text-2xl font-bold tracking-tight">{t('name')}</span>
      </div>
      <p className="text-sm text-muted-foreground">{t('tagline')}</p>
    </div>
  );
}
