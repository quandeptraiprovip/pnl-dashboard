'use client';

import { formatCurrency } from '@/lib/pnl';

interface PnLStats {
  symbol: string;
  totalTransactions: number;
  totalProfit: number;
  totalCommission: number;
  netProfit: number;
  closeShort: number;
  closeLong: number;
  winRate: number;
  avgProfit: number;
  profitableCount: number;
  losingCount: number;
  maxProfit: number;
  maxLoss: number;
  lastUpdate: string;
}

interface PnLStatsHeaderProps {
  stats: PnLStats | null;
  onUpdate?: () => void;
  isUpdating?: boolean;
}

export function PnLStatsHeader({ stats, onUpdate, isUpdating = false }: PnLStatsHeaderProps) {
  if (!stats || stats.totalTransactions === 0) {
    return null;
  }

  const isProfitable = stats.totalProfit >= 0;

  return (
    <div className="mb-8 rounded-3xl border-2 border-white/20 bg-gradient-to-br from-slate-900/80 via-slate-800/50 to-slate-900/80 p-8 shadow-2xl backdrop-blur">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-slate-400 mb-2">All-Time Portfolio Performance</p>
          <p className="text-3xl font-bold text-white">{stats.symbol}</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-slate-500">Updated: {new Date(stats.lastUpdate).toLocaleString('en-CA')}</p>
          {onUpdate && (
            <button
              onClick={onUpdate}
              disabled={isUpdating}
              aria-label="Update portfolio stats"
              className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {isUpdating ? 'Updating...' : 'Update'}
            </button>
          )}
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid gap-6 md:grid-cols-3 mb-8">
        {/* Total Profit */}
        <div className="relative rounded-2xl border-2 border-white/10 bg-white/5 p-6 backdrop-blur">
          <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Total Profit/Loss</p>
          <p
            className={`text-4xl font-bold mb-1 ${
              isProfitable ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {formatCurrency(stats.totalProfit)}
          </p>
          <p className="text-sm text-slate-400">
            {isProfitable ? '📈 Profitable' : '📉 Loss'}
          </p>
        </div>

        {/* Net Profit */}
        <div className="relative rounded-2xl border-2 border-white/10 bg-white/5 p-6 backdrop-blur">
          <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Net Profit (After Fees)</p>
          <p
            className={`text-4xl font-bold mb-1 ${
              stats.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {formatCurrency(stats.netProfit)}
          </p>
          <p className="text-sm text-slate-500">
            -{formatCurrency(stats.totalCommission)} fees
          </p>
        </div>

        {/* Win Rate */}
        <div className="relative rounded-2xl border-2 border-white/10 bg-white/5 p-6 backdrop-blur">
          <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Win Rate</p>
          <p className="text-4xl font-bold text-emerald-300 mb-1">
            {stats.winRate.toFixed(1)}%
          </p>
          <p className="text-sm text-slate-400">
            {stats.profitableCount} of {stats.totalTransactions} trades
          </p>
        </div>
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
          <p className="text-xs text-slate-500 mb-1">Avg Profit</p>
          <p className="text-xl font-bold text-slate-200">{formatCurrency(stats.avgProfit)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
          <p className="text-xs text-slate-500 mb-1">Max Profit</p>
          <p className="text-xl font-bold text-emerald-300">{formatCurrency(stats.maxProfit)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
          <p className="text-xs text-slate-500 mb-1">Max Loss</p>
          <p className="text-xl font-bold text-rose-300">{formatCurrency(stats.maxLoss)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
          <p className="text-xs text-slate-500 mb-1">Close Long</p>
          <p className="text-xl font-bold text-blue-300">{stats.closeLong}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
          <p className="text-xs text-slate-500 mb-1">Close Short</p>
          <p className="text-xl font-bold text-purple-300">{stats.closeShort}</p>
        </div>
      </div>
    </div>
  );
}
