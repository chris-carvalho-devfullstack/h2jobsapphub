import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { fetchActiveH2Jobs } from '@/lib/dol/fetcher';

export const maxDuration = 60;

const BATCH_SIZE = 200;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const { jobs, errors } = await fetchActiveH2Jobs();

    if (jobs.length === 0) {
      return NextResponse.json({
        ok: errors.length === 0,
        synced: 0,
        errors,
        message: 'Nenhuma vaga H-2A ou H-2B ativa retornada pelos feeds.',
      });
    }

    const supabase = getSupabaseAdmin();
    let syncedCount = 0;

    for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
      const batch = jobs.slice(i, i + BATCH_SIZE);

      const { error } = await supabase
        .from('jobs')
        .upsert(batch, {
          onConflict: 'case_number',
          ignoreDuplicates: false,
        });

      if (error) {
        throw new Error(`Erro no upsert (lote ${i}): ${error.message}`);
      }

      syncedCount += batch.length;
    }

    return NextResponse.json({
      ok: true,
      synced: syncedCount,
      errors,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    console.error('[Cron sync-jobs] Falha:', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}