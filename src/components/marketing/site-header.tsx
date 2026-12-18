import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="frame">
        <Link className="brand" href="/">
          <ShieldCheck size={34} />
          SiteCare
        </Link>
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          <Link href="/#features">Features</Link>
          <Link href="/#sample-report">Sample report</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/#faq">FAQ</Link>
        </nav>
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href="/login">Sign in</Link>
          <Link className="cta" href="/signup">
            Start free
          </Link>
        </div>
      </div>
      <nav
        aria-label="Mobile"
        className="flex justify-evenly border-t border-slate-100 py-3 text-xs md:hidden"
      >
        <Link href="/#features">Features</Link>
        <Link href="/#sample-report">Sample report</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/#faq">FAQ</Link>
      </nav>
    </header>
  );
}
