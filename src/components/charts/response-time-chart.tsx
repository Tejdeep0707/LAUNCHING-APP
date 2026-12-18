'use client';

import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface LatencyPoint {
  time: string;
  ms: number;
  site?: string;
  id?: string;
}

export function ResponseTimeChart({ data }: { data: LatencyPoint[] }) {
  const [filter, setFilter] = useState('');
  const sites = new Map(data.filter((d) => d.id).map((d) => [d.id, d.site]));
  const selected = sites.has(filter) ? filter : '';
  const points = selected ? data.filter((d) => d.id === selected) : data;
  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
        No response-time data recorded yet. Run a check to populate latency history.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-slate-500">
          Average{' '}
          <strong className="ml-1 text-xl text-slate-900">
            {Math.round(points.reduce((sum, p) => sum + p.ms, 0) / points.length)} ms
          </strong>
        </span>
        {sites.size > 0 && (
          <select
            className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
            value={selected}
            aria-label="Filter response times by website"
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All websites</option>
            {[...sites].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              minTickGap={30}
              dataKey="time"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
              unit="ms"
            />
            <Tooltip
              labelFormatter={(time, payload) =>
                [payload?.[0]?.payload.site, time].filter(Boolean).join(' · ')
              }
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
              }}
            />
            <Area
              type="linear"
              name="Response"
              unit=" ms"
              isAnimationActive={false}
              dot={points.length < 3}
              dataKey="ms"
              stroke="#4f46e5"
              strokeWidth={2}
              fill="url(#latencyFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
