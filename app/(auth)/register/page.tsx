'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const registerSchema = z.object({
  orgName: z.string().min(2),
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const t = useTranslations('auth');
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  // Org + first master_admin are created server-side (service role) so the
  // profile row and org row are atomic; see /api/internal/register.
  const onSubmit = async (values: RegisterForm) => {
    setSubmitting(true);
    const res = await fetch('/api/internal/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: 'unknown' }));
      toast.error(`${t('invalidCredentials')} (${error})`);
      setSubmitting(false);
      return;
    }
    router.replace('/login');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('registerTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="orgName">{t('orgName')}</Label>
            <Input id="orgName" aria-invalid={!!errors.orgName} {...register('orgName')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fullName">{t('fullName')}</Label>
            <Input id="fullName" aria-invalid={!!errors.fullName} {...register('fullName')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t('email')}</Label>
            <Input id="email" type="email" aria-invalid={!!errors.email} {...register('email')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t('password')}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...register('password')}
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {t('register')}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted-foreground">
          {t('haveAccount')}{' '}
          <Link href="/login" className="text-primary hover:underline">
            {t('signIn')}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
