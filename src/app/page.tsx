import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PLANS } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'SiteCare — Website Monitoring & Monthly Client Care Reports for Agencies',
  description:
    'Monitor client websites for downtime and SSL expiry, log maintenance work, and generate branded monthly PDF reports. Built for freelance web developers and agencies.',
  openGraph: {
    title: 'SiteCare — Website Monitoring & Monthly Client Reports',
    description:
      'Protect client websites from downtime and SSL expiry while proving your monthly retainer value with 1-click PDF reports.',
    type: 'website',
  },
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">SiteCare</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#workflow" className="hover:text-slate-900">How it works</a>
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
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 pt-16 pb-14 text-center sm:px-6">
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            For freelance web developers & small agencies (5–50 client sites)
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Monitor client websites & send branded monthly care reports in 1 click.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Catch downtime and expiring SSL certificates before your clients do, track every
            maintenance task, and generate clean PDF reports that justify your monthly retainers.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup">
              <Button size="lg">
                Monitor 3 websites free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button variant="outline" size="lg">
                View INR & USD Pricing
              </Button>
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Free up to 3 sites
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Starter ₹299/mo (\$5/mo)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Agency ₹799/mo (\$15/mo)
            </span>
          </div>
        </section>

        {/* Dashboard Preview */}
        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium uppercase text-slate-400">Workspace Preview</p>
                <p className="text-base font-semibold text-slate-900">PixelCraft Web Studio</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                All client sites monitored
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Monitored Sites</p>
                <p className="mt-1 text-xl font-bold text-slate-900">18</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Healthy</p>
                <p className="mt-1 text-xl font-bold text-emerald-600">18</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">SSL Warnings</p>
                <p className="mt-1 text-xl font-bold text-amber-600">1</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Monthly Reports</p>
                <p className="mt-1 text-xl font-bold text-indigo-600">Ready</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you need to run website care retainers
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Built for Next.js, Webflow, Shopify, WordPress, and custom client websites.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <Card>
                <CardContent className="p-6 space-y-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Automated Uptime & Latency</h3>
                  <p className="text-sm text-slate-600">
                    Scheduled worker checks HTTP status codes and response times, opening incidents only after consecutive failures to prevent false alarms.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Lock className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">SSL Expiry & SSRF Security</h3>
                  <p className="text-sm text-slate-600">
                    Inspects TLS certificates and alerts you before expiry. Every check enforces strict DNS & IP validation against SSRF risks.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <FileText className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Branded Monthly PDF Reports</h3>
                  <p className="text-sm text-slate-600">
                    Combines real uptime, downtime duration, SSL status, and completed maintenance work into a downloadable PDF or revocable public link.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Wrench className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Maintenance Task Logs</h3>
                  <p className="text-sm text-slate-600">
                    Track updates, backups, and bug fixes per client site with due dates, overdue alerts, and work-performed notes.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <Bell className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Deduplicated Email Alerts</h3>
                  <p className="text-sm text-slate-600">
                    Confirmed downtime, recovery, and SSL expiry alerts via Resend with delivery tracking and configurable thresholds.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 space-y-2">
                  <ShieldCheck className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-semibold">Multi-Tenant Isolation</h3>
                  <p className="text-sm text-slate-600">
                    Every query is protected by Supabase Row Level Security so each agency workspace stays strictly isolated.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
            How SiteCare works in 3 steps
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <span className="text-xs font-bold text-indigo-600">STEP 1</span>
              <h3 className="mt-2 font-semibold">Add clients & websites</h3>
              <p className="mt-1 text-sm text-slate-600">
                Add your client sites in seconds and set check intervals and failure thresholds.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <span className="text-xs font-bold text-indigo-600">STEP 2</span>
              <h3 className="mt-2 font-semibold">Log your maintenance work</h3>
              <p className="mt-1 text-sm text-slate-600">
                Record dependency updates, security checks, and fixes as you complete them.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <span className="text-xs font-bold text-indigo-600">STEP 3</span>
              <h3 className="mt-2 font-semibold">Send monthly PDF reports</h3>
              <p className="mt-1 text-sm text-slate-600">
                Export a branded monthly PDF or share a revocable public link to show clear ROI.
              </p>
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Simple, middle-class-friendly pricing
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Start free. Upgrade only when your client list grows.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3 text-left">
              {Object.values(PLANS).map((plan) => (
                <Card key={plan.id}>
                  <CardContent className="p-6 space-y-3">
                    <h3 className="font-semibold text-lg">{plan.name}</h3>
                    <p className="text-xs text-slate-500">{plan.tagline}</p>
                    <p className="text-2xl font-bold">
                      ₹{plan.priceInrMonthly}
                      <span className="text-sm font-normal text-slate-500">
                        /mo (${plan.priceUsdMonthly}/mo)
                      </span>
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="mt-8">
              <Link href="/pricing">
                <Button variant="outline">Compare all plans & currencies</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight">Frequently Asked Questions</h2>
          <div className="mt-8 space-y-4">
            <Card>
              <CardContent className="p-5">
                <h3 className="font-semibold text-sm">Does SiteCare work for non-WordPress sites?</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Yes. SiteCare monitors any public HTTP/HTTPS website—Next.js, Webflow, Shopify, WordPress, Framer, or custom stacks.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <h3 className="font-semibold text-sm">Are client contact details exposed on public report links?</h3>
                <p className="mt-1 text-sm text-slate-600">
                  No. Public report links only display uptime, incident summaries, SSL status, and completed maintenance tasks—never private client emails, phone numbers, or internal notes.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        © 2026 SiteCare. Built for freelance web developers & agencies.
      </footer>
    </div>
  );
}
