'use client';

import {
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  TooltipProps,
} from 'recharts';

import { formatCurrency } from '@/lib/pnl';

type ChartPoint = {
  date: string;
  balance: number;
};

type EquityChartProps = {
  data: ChartPoint[];
};

function ChartTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) {
    return null;
  }

  const balance = payload[0]?.value;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white shadow-soft">
      <p className="text-slate-400">{label}</p>
      <p className="mt-1 font-semibold">{typeof balance === 'number' ? formatCurrency(balance) : '-'}</p>
    </div>
  );
}

export function EquityChart({ data }: EquityChartProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Performance</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Equity curve</h2>
      </div>
      <div className="h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: -10 }}>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.15)" strokeDasharray="4 4" />
            <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }} tickLine={false} />
            <YAxis tickFormatter={(value) => `$${Number(value).toFixed(0)}`} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={{ stroke: 'rgba(148, 163, 184, 0.2)' }} tickLine={false} width={70} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="balance" stroke="#34d399" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
