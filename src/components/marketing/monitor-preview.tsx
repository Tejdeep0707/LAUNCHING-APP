'use client';

import { useState } from 'react';
import { Activity, ArrowUpRight, FileText, Layers3, ShieldCheck } from 'lucide-react';

const periods = [
  {
    label: '24h',
    uptime: '100%',
    latency: 184,
    incidents: 0,
    points: [
      50, 43, 49, 35, 39, 37, 55, 51, 40, 46, 38, 45, 34, 17, 36, 32, 40, 49, 47, 50, 33, 37, 26,
      32, 30, 44, 47, 39, 55, 44, 41, 46, 35, 41, 39, 30, 36, 32, 44, 40, 45, 39,
    ],
  },
  {
    label: '7d',
    uptime: '99.96%',
    latency: 201,
    incidents: 1,
    points: [
      34, 30, 52, 45, 60, 41, 40, 52, 40, 29, 36, 31, 22, 48, 52, 49, 39, 31, 18, 37, 35, 42, 40,
      42, 30, 43, 29, 26, 45, 51, 39, 52, 48,
    ],
  },
  {
    label: '30d',
    uptime: '99.98%',
    latency: 192,
    incidents: 2,
    points: [
      44, 35, 31, 38, 42, 50, 41, 50, 34, 39, 23, 31, 30, 38, 42, 50, 32, 21, 40, 42, 49, 35, 45,
      22, 35, 41, 39, 52, 38, 43,
    ],
  },
];

export function MonitorPreview() {
  const [index, setIndex] = useState(0);
  const period = periods[index];
  const path = period.points
    .map((y, i) => (i ? 'L' : 'M') + (i * 460) / (period.points.length - 1) + ' ' + y)
    .join(' ');
  return (
    <section className="monitor-demo" aria-label="Interactive example of site monitoring">
      <div className="flex items-center gap-2 text-sm font-bold">
        <span className="demo-logo">
          <Layers3 size={18} />
        </span>
        studio.example
        <span className="ml-auto flex items-center gap-2 text-xs font-semibold text-emerald-300">
          <i className="status-light" />
          Online
        </span>
      </div>
      <div aria-live="polite" className="demo-stats">
        <div>
          Uptime<strong>{period.uptime}</strong>
        </div>
        <div>
          Avg. response
          <strong>
            {period.latency}
            <small> ms</small>
          </strong>
        </div>
        <div>
          Incidents<strong>{period.incidents}</strong>
        </div>
      </div>
      <div className="flex items-center justify-between gap-1 text-xs">
        <span className="flex items-center gap-2">
          <Activity size={15} color="#a6a5ff" />
          Response time
        </span>
        <div className="periods">
          {periods.map((p, i) => (
            <button key={p.label} aria-pressed={i === index} onClick={() => setIndex(i)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox="0 0 460 88"
        preserveAspectRatio="none"
        className="my-3 h-24 w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="preview-area" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#8882ff" stopOpacity=".55" />
            <stop offset="1" stopColor="#8882ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[10, 35, 60, 85].map((y) => (
          <path key={y} d={`M0 ${y}h460`} stroke="#ffffff21" strokeDasharray="3 4" />
        ))}
        <path d={path + ' V88 H0Z'} fill="url(#preview-area)" />
        <path d={path} stroke="#acaaff" strokeWidth="2.4" strokeLinejoin="round" fill="none" />
      </svg>
      <div className="flex h-6 gap-[3px]" aria-hidden="true">
        {Array.from({ length: 56 }, (_, i) => (
          <i
            key={i}
            className={
              'flex-1 rounded-sm ' +
              (period.incidents && (i === 15 || (index === 2 && i === 42))
                ? 'bg-amber-300'
                : 'bg-emerald-300')
            }
          />
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2 text-xs text-indigo-100">
        <ShieldCheck size={16} color="#6ee7b7" /> SSL valid
        <span className="ml-auto">Sample data</span>
      </div>
      <a
        className="demo-report"
        href="/api/sample-report/pdf"
        target="_blank"
        rel="noopener noreferrer"
      >
        <FileText size={21} />
        <span>
          Monthly care report<small>Open sample PDF</small>
        </span>
        <ArrowUpRight size={18} />
      </a>
    </section>
  );
}
