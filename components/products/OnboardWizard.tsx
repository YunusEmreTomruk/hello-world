'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ANGLES = ['front', 'back', 'left', 'right', 'top'] as const;
type Angle = (typeof ANGLES)[number];

const basicInfoSchema = z.object({
  name: z.string().min(2),
  sku: z.string().min(2),
  barcode: z.string().min(6),
  brand: z.string().min(1),
  category: z.string().min(1),
  weight_g: z.coerce.number().int().positive(),
  width_mm: z.coerce.number().int().positive(),
  height_mm: z.coerce.number().int().positive(),
  depth_mm: z.coerce.number().int().positive(),
});

type BasicInfo = z.infer<typeof basicInfoSchema>;

/**
 * 4-step product training workflow:
 * 1. basic info → 2. five required photo angles → 3. review & submit
 * (creates product with is_trained=false + webhooks the ML pipeline)
 * → 4. confirmation with ETA.
 */
export function OnboardWizard() {
  const t = useTranslations('products');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [step, setStep] = useState(1);
  const [info, setInfo] = useState<BasicInfo | null>(null);
  const [photos, setPhotos] = useState<Partial<Record<Angle, File>>>({});
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BasicInfo>({ resolver: zodResolver(basicInfoSchema) });

  const allPhotos = ANGLES.every((a) => photos[a]);

  const submit = async () => {
    if (!me || !info) return;
    setSubmitting(true);
    const supabase = createClient();
    try {
      const { data: product, error } = await supabase
        .from('products')
        .insert({ ...info, org_id: me.orgId, is_trained: false })
        .select()
        .single();
      if (error || !product) throw error;

      for (const angle of ANGLES) {
        const file = photos[angle]!;
        await supabase.storage
          .from('product-images')
          .upload(`${me.orgId}/${product.id}/${angle}.jpg`, file, { upsert: true });
      }

      // Queue for the AI training pipeline.
      await fetch('/api/internal/queue-training', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id }),
      });

      setStep(4);
    } catch {
      toast.error('Product submission failed — nothing was queued. Check the form and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepTitles = [t('onboardStep1'), t('onboardStep2'), t('onboardStep3'), t('onboardStep4')];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {step}/4 — {stepTitles[step - 1]}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {step === 1 && (
          <form
            onSubmit={handleSubmit((values) => {
              setInfo(values);
              setStep(2);
            })}
            className="space-y-4"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="p-name">{t('name')}</Label>
                <Input id="p-name" aria-invalid={!!errors.name} {...register('name')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-sku">{t('sku')}</Label>
                <Input id="p-sku" aria-invalid={!!errors.sku} {...register('sku')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-barcode">{t('barcode')}</Label>
                <Input id="p-barcode" aria-invalid={!!errors.barcode} {...register('barcode')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-brand">{t('brand')}</Label>
                <Input id="p-brand" aria-invalid={!!errors.brand} {...register('brand')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-category">{t('category')}</Label>
                <Input id="p-category" aria-invalid={!!errors.category} {...register('category')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-weight">{t('weight')}</Label>
                <Input id="p-weight" type="number" aria-invalid={!!errors.weight_g} {...register('weight_g')} />
              </div>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t('dimensions')}</legend>
              <div className="grid grid-cols-3 gap-2">
                <Input type="number" aria-label="W" placeholder="W" {...register('width_mm')} />
                <Input type="number" aria-label="H" placeholder="H" {...register('height_mm')} />
                <Input type="number" aria-label="D" placeholder="D" {...register('depth_mm')} />
              </div>
            </fieldset>
            <Button type="submit">{t('next')}</Button>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('onboardPhotosHint')}</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {ANGLES.map((angle) => (
                <div key={angle} className="space-y-1">
                  <Label htmlFor={`photo-${angle}`} className="capitalize">
                    {angle} {photos[angle] && '✓'}
                  </Label>
                  <Input
                    id={`photo-${angle}`}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setPhotos((prev) => ({ ...prev, [angle]: file }));
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)}>
                {t('back')}
              </Button>
              <Button onClick={() => setStep(3)} disabled={!allPhotos}>
                {t('next')}
              </Button>
            </div>
          </div>
        )}

        {step === 3 && info && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">{t('name')}</dt>
              <dd>{info.name}</dd>
              <dt className="text-muted-foreground">{t('sku')}</dt>
              <dd>{info.sku}</dd>
              <dt className="text-muted-foreground">{t('barcode')}</dt>
              <dd>{info.barcode}</dd>
              <dt className="text-muted-foreground">{t('weight')}</dt>
              <dd>{info.weight_g} g</dd>
            </dl>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)}>
                {t('back')}
              </Button>
              <Button onClick={submit} disabled={submitting}>
                {t('submitForTraining')}
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" aria-hidden />
            <p>{t('onboardSubmitted')}</p>
            <Button onClick={() => router.push('/products')}>{t('title')}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
