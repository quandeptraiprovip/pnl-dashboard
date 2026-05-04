import { DashboardMetrics, formatCurrency, formatPercent } from '@/lib/pnl';

type StatsCardsProps = {
  metrics: DashboardMetrics;
};

function StatCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-soft backdrop-blur">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</p>
      <p className={`mt-4 text-3xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

export function StatsCards({ metrics }: StatsCardsProps) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Current balance" value={formatCurrency(metrics.currentBalance)} tone="text-white" />
      <StatCard label="Total PnL" value={formatCurrency(metrics.totalPnL)} tone={metrics.totalPnL >= 0 ? 'text-emerald-300' : 'text-rose-300'} />
      <StatCard label="Max drawdown" value={formatPercent(metrics.maxDrawdown)} tone="text-amber-300" />
      <StatCard label="Win / loss days" value={`${metrics.winDays} / ${metrics.lossDays}`} tone="text-sky-300" />
    </section>
  );
}
