'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Bell,
  CheckSquare,
  CreditCard,
  FileText,
  Globe,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { logoutAction } from '@/features/auth/actions';

interface DashboardShellProps {
  agencyName: string;
  planName: string;
  userEmail: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: Activity },
  { href: '/dashboard/websites', label: 'Websites', icon: Globe },
  { href: '/dashboard/clients', label: 'Clients', icon: Users },
  { href: '/dashboard/tasks', label: 'Maintenance', icon: CheckSquare },
  { href: '/dashboard/reports', label: 'Reports', icon: FileText },
  { href: '/dashboard/alerts', label: 'Alerts', icon: Bell },
  { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export function DashboardShell({ agencyName, planName, userEmail, children }: DashboardShellProps) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);

  const navContent = (
    <div className="flex min-h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-3 pt-1">
          <Link
            href="/dashboard"
            onClick={() => drawer.current?.close()}
            className="flex items-center gap-2.5 text-slate-900"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight">SiteCare</span>
          </Link>
          <Badge variant="default">{planName}</Badge>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="truncate text-xs font-semibold text-slate-800">{agencyName}</p>
          <p className="truncate text-[11px] text-slate-500">{userEmail}</p>
        </div>

        <Link
          href="/workspaces"
          className="block px-3 text-sm font-semibold text-indigo-200 hover:text-white"
        >
          Switch workspace &amp; invites
        </Link>
        <nav className="space-y-1" aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => drawer.current?.close()}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <form action={logoutAction} className="pt-4 border-t border-slate-200">
        <button
          type="submit"
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </form>
    </div>
  );

  return (
    <div className="workspace min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="font-bold">SiteCare</span>
        </Link>
        <button
          type="button"
          aria-label="Toggle navigation"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          <Menu size={21} />
        </button>
      </header>

      {/* Mobile Drawer */}
      <dialog
        ref={drawer}
        className="rail m-0 h-dvh max-h-dvh w-72 p-4 backdrop:bg-slate-950/50"
        aria-label="Workspace menu"
        onClick={(event) => {
          if (event.clientX > event.currentTarget.getBoundingClientRect().right)
            drawer.current?.close();
        }}
      >
        <button
          aria-label="Close navigation"
          className="ml-auto block p-2"
          onClick={() => drawer.current?.close()}
        >
          <X size={20} />
        </button>
        {navContent}
      </dialog>

      <div className="flex">
        {/* Desktop Sidebar */}
        <aside className="rail overflow-y-auto hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-slate-200 bg-white p-4">
          {navContent}
        </aside>

        <main className="min-w-0 flex-1 lg:pl-64">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
