'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface SiteRow {
  id: string;
  name: string;
  address: string;
  status: string;
  latency: number | null;
  checked: string;
  days: number | null;
  warning: boolean;
  delayed: boolean;
}

export function SiteList({ sites }: { sites: SiteRow[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('new');
  const term = query.trim().toLowerCase();
  const visible = sites.filter(
    (s) =>
      (filter === 'all' ||
        s.status === filter ||
        (filter === 'ssl' && s.warning) ||
        (filter === 'late' && s.delayed)) &&
      [s.name, s.address].some((text) => text.toLowerCase().includes(term)),
  );
  if (sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'slow') visible.sort((a, b) => (b.latency ?? -1) - (a.latency ?? -1));
  if (sort === 'expiry') visible.sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity));

  return (
    <section aria-label="Website inventory">
      <div className="site-tools">
        <label className="relative col-span-2 md:col-span-1">
          <Search className="absolute top-3 left-3 text-slate-500" size={18} />
          <input
            type="search"
            className="w-full pl-10"
            aria-label="Search websites"
            placeholder="Search name or URL"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter websites"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="up">Up</option>
          <option value="down">Down</option>
          <option value="pending">Pending</option>
          <option value="paused">Paused</option>
          <option value="ssl">SSL warning</option>
          <option value="late">Delayed</option>
        </select>
        <select aria-label="Sort websites" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="new">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="slow">Slowest first</option>
          <option value="expiry">SSL expiry</option>
        </select>
      </div>
      <p className="my-4 text-xs font-semibold text-slate-500" role="status">
        Showing {visible.length} of {sites.length} websites
      </p>
      <div className="site-list">
        <div aria-hidden className="site-row site-head">
          <span>Website</span>
          <span>Status</span>
          <span>Response</span>
          <span>SSL expiry</span>
          <span>Last check</span>
        </div>
        {visible.map((s) => (
          <Link key={s.id} href={`/dashboard/websites/${s.id}`} className="site-row">
            <div className="min-w-0">
              <p className="truncate font-bold">{s.name}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{s.address}</p>
            </div>
            <div>
              <Badge
                variant={s.status === 'up' ? 'success' : s.status === 'down' ? 'danger' : 'muted'}
              >
                {s.status.toUpperCase()}
              </Badge>
            </div>
            <div>
              <small>Response</small>
              {s.latency === null ? '—' : s.latency + ' ms'}
            </div>
            <div className={s.warning ? 'font-bold text-amber-700' : ''}>
              <small>SSL expiry</small>
              {s.days === null
                ? '—'
                : s.days < 0
                  ? 'Expired'
                  : s.days === 0
                    ? 'Today'
                    : s.days + 'd left'}
            </div>
            <div className={s.delayed ? 'font-bold text-amber-700' : ''}>
              <small>Last check</small>
              {s.delayed ? 'Delayed · ' : ''}
              {s.checked}
            </div>
            <ChevronRight size={16} className="text-slate-400" />
          </Link>
        ))}
        {!visible.length && (
          <div className="py-12 text-center text-sm">
            No websites match your filters.
            <button
              className="mx-auto mt-3 block font-bold text-indigo-600"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
