import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  MessageSquare,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { LandingPricing } from '@/components/marketing/landing-pricing';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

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

const BUILT_FOR = ['Next.js', 'Webflow', 'Shopify', 'WordPress'];

const TESTIMONIAL_PLACEHOLDERS = [
  {
    quote:
      '[Placeholder: Replace with real quote — e.g., how monthly PDF reports helped keep a client on retainer.]',
    author: '[Placeholder: Freelancer Name]',
    role: '[Placeholder: Web Studio / City]',
  },
  {
    quote:
      '[Placeholder: Replace with real quote — e.g., catching an expiring SSL certificate before a client noticed.]',
    author: '[Placeholder: Agency Owner]',
    role: '[Placeholder: Agency Name]',
  },
  {
    quote:
      '[Placeholder: Replace with real quote — e.g., saving hours at the end of every month.]',
    author: '[Placeholder: Developer Name]',
    role: '[Placeholder: Freelance Developer]',
  },
];

const FAQS = [
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. You can cancel or downgrade your plan anytime from your billing settings. There are no long-term contracts.',
  },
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
    q: 'Can I white-label the monthly PDF reports?',
    a: 'Yes. On Starter and Agency, your agency name and logo appear on the PDF reports and shareable client links.',
  },
  {
    q: 'How many team members can I add?',
    a: 'Free includes 1 user, Starter includes up to 2 team members, and Agency includes up to 10 team members.',
  },
  {
    q: 'What counts as a "monitored site"?',
    a: 'Each website URL you add (for example, yourclient.com or shop.yourclient.com) counts as 1 monitored site. You can pause or remove sites anytime.',
  },
  {
    q: 'What is your refund policy?',
    a: 'Start free with 3 sites first. If you upgrade and run into an issue within 7 days, reach out to support for a full refund.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">SiteCare</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#sample-report" className="hover:text-slate-900">Sample Report</a>
            <a href="#features" className="hover:text-slate-900">Features</a>
            <Link href="/pricing" className="hover:text-slate-900">Pricing</Link>
            <a href="#faq" className="hover:text-slate-900">FAQ</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Start Free</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Hero */}
        <section className="mx-auto max-w-5xl px-4 pt-16 pb-12 text-center sm:px-6">
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            For freelance web developers & small agencies
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Prove your retainer&apos;s value with one-click monthly client reports.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Turn automated uptime checks, SSL expiry alerts, and your completed maintenance work
            into a branded PDF report your clients actually read.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup">
              <Button size="lg">
                Start monitoring 3 sites free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="/api/sample-report/pdf" target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="lg">
                <Download className="h-4 w-4" />
                See a sample report
              </Button>
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Free for 3 websites
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> No credit card required
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Ready in under 2 minutes
            </span>
          </div>
        </section>

        {/* 2. Social Proof (Clearly Marked Placeholders) */}
        <section className="border-y border-slate-200 bg-white py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <p className="text-xs font-medium text-slate-500">
                [Placeholder: Replace with real count — e.g. Trusted by X+ agencies monitoring Y+ client sites]
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1">Built for:</span>
                {BUILT_FOR.map((stack) => (
                  <span
                    key={stack}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {stack}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {TESTIMONIAL_PLACEHOLDERS.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-left"
                >
                  <p className="text-xs leading-relaxed text-slate-600">{item.quote}</p>
                  <p className="mt-3 text-xs font-semibold text-slate-800">{item.author}</p>
                  <p className="text-[11px] text-slate-500">{item.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Sample Report Visual Preview */}
        <section id="sample-report" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              What your clients receive every month
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Clean, easy-to-read proof of uptime, SSL health, and every fix you completed.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Your Agency Name & Logo
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  Monthly Website Care Report — Sample Client Co.
                </h3>
                <p className="text-xs text-slate-500">Reporting period: Nov 1 – Nov 30</p>
              </div>
              <a href="/api/sample-report/pdf" target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline">
                  <Download className="h-3.5 w-3.5" />
                  Download sample PDF
                </Button>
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

        {/* 4. Features (Plain Language) */}
        <section id="features" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you need to run client care retainers
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Simple tools that save hours every month and keep client sites healthy.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <Card>
                <CardContent className="p-6 space-y-2">
                  <FileText className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Branded monthly PDF reports</h3>
                  <p className="text-sm text-slate-600">
                    Combine real uptime, downtime totals, SSL health, and completed tasks into a
                    downloadable PDF or shareable client link.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">24/7 uptime & speed checks</h3>
                  <p className="text-sm text-slate-600">
                    We check your client sites automatically and confirm failures twice before
                    opening an incident so you avoid false alarms.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Lock className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">SSL expiry alerts</h3>
                  <p className="text-sm text-slate-600">
                    Track HTTPS certificate expiration dates and get notified days before a
                    certificate expires and breaks a client site.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Wrench className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Maintenance task logs</h3>
                  <p className="text-sm text-slate-600">
                    Record updates, backups, and bug fixes per site. Completed tasks flow straight
                    into your monthly client reports.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Bell className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Instant downtime & recovery emails</h3>
                  <p className="text-sm text-slate-600">
                    Get clear email notifications when a site goes down and when it comes back
                    online, with total downtime included.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <MessageSquare className="h-5 w-5 text-indigo-600" />
                    <Badge variant="muted">Coming soon</Badge>
                  </div>
                  <h3 className="font-semibold">Slack, Telegram and WhatsApp alerts</h3>
                  <p className="text-sm text-slate-600">
                    Send downtime and SSL alerts directly to your team chat or WhatsApp so you can
                    react even faster.
                  </p>
                </CardContent>
              </Card>

              <Card className="md:col-span-3">
                <CardContent className="p-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-indigo-600 mt-0.5 shrink-0" />
                    <div>
                      <h3 className="font-semibold">Private and secure by design</h3>
                      <p className="text-sm text-slate-600">
                        Your client data stays strictly separated inside your own agency workspace,
                        and public report links never expose private client emails or phone numbers.
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 shrink-0">
                    Security: Enforced via Postgres Row Level Security & SSRF-safe URL checks.
                  </p>
                </CardContent>
              </Card>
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

        {/* 6. FAQ (8 Questions) */}
        <section id="faq" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
              Frequently Asked Questions
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
              {FAQS.map((item) => (
                <Card key={item.q}>
                  <CardContent className="p-5">
                    <h3 className="font-semibold text-sm text-slate-900">{item.q}</h3>
                    <p className="mt-1.5 text-sm text-slate-600">{item.a}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Final Conversion CTA */}
        <section className="border-t border-slate-200 bg-indigo-600 py-14 text-white">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Start monitoring 3 sites free.
            </h2>
            <p className="mt-2 text-sm text-indigo-100 sm:text-base">
              Set up your first client report in under 2 minutes. No credit card required.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/signup">
                <Button size="lg" variant="secondary">
                  Create free account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="/api/sample-report/pdf" target="_blank" rel="noopener noreferrer">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-indigo-300 bg-transparent text-white hover:bg-indigo-500"
                >
                  See a sample report
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        © 2026 SiteCare. Built for freelance web developers & agencies.
      </footer>
    </div>
  );
}
