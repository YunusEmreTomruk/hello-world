'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

const COMMON_TIMEZONES = [
  'UTC',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
];

/** Profile: name, timezone (drives all date display), language, theme, password. */
export function ProfileSettings() {
  const t = useTranslations('settings');
  const tAuth = useTranslations('auth');
  const router = useRouter();
  const { data: me, refetch } = useCurrentUser();
  const [fullName, setFullName] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [locale, setLocale] = useState('en');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (me) {
      setFullName(me.user.full_name ?? '');
      setTimezone(me.user.timezone);
      setLocale(me.user.locale);
    }
  }, [me]);

  const save = async () => {
    if (!me) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, timezone, locale })
      .eq('id', me.user.id);
    if (error) {
      toast.error('Profile save failed — your settings are unchanged. Try again.');
      return;
    }
    // Locale is read from the cookie by next-intl on the server.
    document.cookie = `locale=${locale}; path=/; max-age=31536000`;
    await refetch();
    router.refresh();
    toast.success(t('profileTitle'));
  };

  const changePassword = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast.error(`${t('changePassword')}: ${error.message}`);
      return;
    }
    setNewPassword('');
    toast.success(t('changePassword'));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('profileTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pf-name">{tAuth('fullName')}</Label>
            <Input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-tz">{t('timezone')}</Label>
            <Select id="pf-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-locale">{t('language')}</Label>
            <Select id="pf-locale" value={locale} onChange={(e) => setLocale(e.target.value)}>
              <option value="en">English</option>
              <option value="tr">Türkçe</option>
            </Select>
          </div>
          <Button onClick={save}>{t('profileTitle')}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('changePassword')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pf-password">{tAuth('newPassword')}</Label>
            <Input
              id="pf-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button onClick={changePassword} disabled={newPassword.length < 8}>
            {t('changePassword')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
