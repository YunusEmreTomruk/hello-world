import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const schema = z.object({ productId: z.string().uuid() });

/** Queue a new product for the ML training pipeline (webhook to ML endpoint). */
export async function POST(request: Request) {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });

  const supabase = createAdminClient();
  const { data: product } = await supabase
    .from('products')
    .select('*')
    .eq('id', parsed.data.productId)
    .eq('org_id', auth.profile.org_id)
    .single();
  if (!product) return NextResponse.json({ error: 'not found' }, { status: 404 });

  // Placeholder integration: POST to the ML team's training endpoint.
  if (process.env.ML_ENDPOINT) {
    await fetch(`${process.env.ML_ENDPOINT}/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: product.id,
        org_id: product.org_id,
        sku: product.sku,
        barcode: product.barcode,
        images_path: `product-images/${product.org_id}/${product.id}/`,
      }),
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true });
}
