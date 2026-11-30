import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { JobDetailClient } from '@/components/vagas/JobDetailClient';
import type { H2Job, UserApplication } from '@/types/database';

interface JobPageProps {
  params: Promise<{ id: string }>;
}

async function JobDetailContent({ params }: JobPageProps) {
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: jobData, error: jobError }, { data: appData }] =
    await Promise.all([
      supabase.from('jobs').select('*').eq('id', id).single(),
      supabase
        .from('user_applications')
        .select('*')
        .eq('user_id', user.id)
        .eq('job_id', id)
        .maybeSingle(),
    ]);

  if (jobError || !jobData) {
    notFound();
  }

  const job = jobData as H2Job;
  const application = (appData ?? null) as UserApplication | null;

  let initialPdfUrl: string | null = null;
  if (application?.pdf_path) {
    const { data: signedData } = await supabase.storage
      .from('resumes')
      .createSignedUrl(application.pdf_path, 3600);
    initialPdfUrl = signedData?.signedUrl ?? null;
  }

  return (
    <JobDetailClient
      job={job}
      initialApplication={application}
      initialPdfUrl={initialPdfUrl}
      userId={user.id}
    />
  );
}

function JobDetailSkeleton() {
  return (
    <div className="min-h-screen bg-slate-950 p-4 sm:p-6">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-8 w-36 rounded-xl bg-slate-900" />
        <div className="h-44 rounded-2xl bg-slate-900" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 rounded-2xl bg-slate-900 lg:col-span-2" />
          <div className="h-72 rounded-2xl bg-slate-900" />
        </div>
      </div>
    </div>
  );
}

export default function JobDetailPage({ params }: JobPageProps) {
  return (
    <Suspense fallback={<JobDetailSkeleton />}>
      <JobDetailContent params={params} />
    </Suspense>
  );
}