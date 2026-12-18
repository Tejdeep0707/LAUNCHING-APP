import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, ArrowRight, CheckCircle2, Download, FileText, Wrench, Plus } from 'lucide-react';
import { LandingPricing } from '@/components/marketing/landing-pricing';
import { MonitorPreview } from '@/components/marketing/monitor-preview';
import { SiteHeader } from '@/components/marketing/site-header';

export const metadata: Metadata = {
  title: 'SiteCare — Monthly Client Care Reports & Website Monitoring for Agencies',
  description:
    'Prove your retainer value with one-click monthly client PDF reports, backed by automated uptime checks, SSL expiry alerts, and maintenance logs.',
  openGraph: {
    title: 'SiteCare — One-Click Monthly Client Care Reports',
    description:
      'Monitor client websites for downtime and SSL expiry, log maintenance work, and send branded monthly PDF reports.',
    type: 'website',
  },
};

const FAQS = [
  {
    q: 'How often does SiteCare check my websites?',
    a: 'Checks run automatically every 15 minutes on Free, every 5 minutes on Starter, and every 1 minute on Agency.',
  },
  {
    q: 'How will I receive downtime and SSL alerts?',
    a: 'Email alerts are included on all plans. Slack, Telegram, and WhatsApp alerts are coming soon.',
  },
  {
    q: 'How long do you keep monitoring history?',
    a: 'SiteCare stores up to 90 days of check history, incident logs, and maintenance records so you can generate past monthly reports.',
  },
  {
    q: 'Can I share reports with clients?',
    a: 'Starter and Agency include PDF reports with your agency name and share links that you can revoke.',
  },
  {
    q: 'How many team members can I add?',
    a: 'Free includes 1 user, Starter includes up to 2 team members, and Agency includes up to 10 team members.',
  },
  {
    q: 'What counts as a "monitored site"?',
    a: 'Each website URL you add (for example, yourclient.com or shop.yourclient.com) counts as 1 monitored site. You can pause or remove sites anytime.',
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <div className="hero">
          <div className="frame hero-grid">
            <div>
              <p className="eyebrow">
                <Activity size={17} /> For freelancers and web agencies
              </p>
              <h1>
                Website care
                <br />
                <span>clients can see.</span>
              </h1>
              <p className="hero-copy">
                Monitor uptime and SSL certificates, log your fixes, and show clients exactly what
                you did in a monthly report.
              </p>
              <div className="hero-actions">
                <Link href="/signup" className="cta">
                  Start monitoring free <ArrowRight size={17} />
                </Link>
                <a href="#sample-report" className="cta quiet">
                  <FileText size={17} /> View sample report
                </a>
              </div>
              <p className="mt-5 flex items-center gap-2 text-[13px] font-medium text-slate-600">
                <CheckCircle2 size={16} className="text-emerald-600" /> 3 websites free{' '}
                <span aria-hidden="true">·</span> No credit card required
              </p>
            </div>
            <MonitorPreview />
          </div>
        </div>
        <section id="features" className="border-y border-slate-200">
          <div className="frame grid gap-8 py-12 md:grid-cols-3">
            {[
              {
                Icon: Activity,
                title: 'Catch downtime',
                text: 'Get email alerts when a site goes down, comes back online or needs an SSL renewal.',
              },
              {
                Icon: Wrench,
                title: 'Track maintenance',
                text: 'Keep updates, backups and fixes organized by website, with notes for your team.',
              },
              {
                Icon: FileText,
                title: 'Share the results',
                text: 'Send a branded PDF or a revocable link with uptime, incidents and completed work.',
              },
            ].map(({ Icon, title, text }) => (
              <div key={title} className="feature">
                <Icon size={23} />
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section id="sample-report" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              A month of care, in one PDF
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Clean, easy-to-read proof of uptime, SSL health, and every fix you completed.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Sample report
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  Monthly Website Care Report — Sample Client Co.
                </h3>
                <p className="text-xs text-slate-500">Reporting period: Nov 1 – Nov 30</p>
              </div>
              <a
                className="cta quiet"
                href="/api/sample-report/pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="h-3.5 w-3.5" />
                Download sample PDF
              </a>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">Uptime</p>
                <p className="mt-1 text-xl font-bold text-emerald-600">99.98%</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">Incidents</p>
                <p className="mt-1 text-xl font-bold text-slate-900">1 (2m)</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">SSL Status</p>
                <p className="mt-1 text-xl font-bold text-slate-900">Valid (64d)</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">Tasks Completed</p>
                <p className="mt-1 text-xl font-bold text-indigo-600">2</p>
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-xs font-semibold text-slate-700">Completed Maintenance Work</p>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Updated packages & verified contact forms — All forms and SSL redirects tested.
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Verified checkout flow & mobile speed — Test order and webhook confirmed.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 5. Pricing */}
        <section className="border-t border-slate-200 bg-slate-50 py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Simple pricing that grows with you.
            </h2>
            <p className="mt-2 mb-8 text-sm text-slate-600">
              Start free with 3 websites and upgrade only when your client list grows.
            </p>
            <LandingPricing />
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="mb-8 text-center text-3xl font-bold tracking-tight">
            Frequently asked questions
          </h2>
          {FAQS.map((item) => (
            <details key={item.q} className="group border-b border-slate-200">
              <summary className="flex cursor-pointer items-center justify-between gap-3 py-5 font-bold">
                {item.q}
                <Plus size={18} className="shrink-0 group-open:rotate-45" />
              </summary>
              <p className="pb-5 text-sm leading-6 text-slate-600">{item.a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="bg-slate-950 text-white">
        <div className="frame flex flex-wrap items-center justify-between gap-6 py-12">
          <div>
            <h2 className="text-2xl font-bold">Monitor your first three sites free.</h2>
            <p className="mt-3 text-xs text-slate-300">© 2026 SiteCare</p>
          </div>
          <Link className="cta" href="/signup">
            Create free account <ArrowRight size={18} />
          </Link>
        </div>
      </footer>
    </>
  );
}
