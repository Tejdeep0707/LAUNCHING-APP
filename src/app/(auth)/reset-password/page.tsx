import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { recoverySession } from '@/server/recovery';
import { PasswordForm } from '@/features/auth/password-form';

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const active = !(await searchParams).expired && (await recoverySession());
  return (
    <main className="auth-screen flex min-h-screen items-center justify-center p-4">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <Link className="brand" href="/">
          <ShieldCheck size={34} />
          SiteCare
        </Link>
        <h1 className="mb-3 mt-7 text-xl font-bold">
          {active ? 'Choose a new password' : 'Request a fresh reset link'}
        </h1>
        {active ? (
          <PasswordForm />
        ) : (
          <>
            <p className="mb-5 text-sm text-slate-600">
              This link is missing, expired or already used. Open the latest email in the browser
              where you requested it.
            </p>
            <Link href="/forgot-password" className="cta">
              Request another link
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
