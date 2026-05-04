'use client';

import { useEffect, useState } from 'react';
import { formatCurrency } from '@/lib/pnl';

interface ProgressData {
  yearMonth: string;
  targetAmount: number | null;
  actualPnl: number;
  progress: number;
  daysPassed: number;
  daysInMonth: number;
  daysLeft: number;
  currentDailyAvg: number;
  dailyPaceNeeded: number;
  projectedPnl: number;
  status: string;
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
  history: Array<{
    yearMonth: string;
    targetAmount: number;
    actualPnl: number;
    difference: number;
    percentDiff: number;
    achieved: boolean;
  }>;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; barColor: string }> = {
  achieved: { label: '✅ Achieved', color: 'text-emerald-300', barColor: 'bg-emerald-400' },
  on_track: { label: '🟢 On Track', color: 'text-emerald-300', barColor: 'bg-emerald-500' },
  slightly_behind: { label: '🟡 Slightly Behind', color: 'text-yellow-300', barColor: 'bg-yellow-500' },
  at_risk: { label: '🟠 At Risk', color: 'text-orange-300', barColor: 'bg-orange-500' },
  off_track: { label: '🔴 Off Track', color: 'text-rose-300', barColor: 'bg-rose-500' },
  no_target: { label: '⚪ No Target', color: 'text-slate-400', barColor: 'bg-slate-600' },
};

export function MonthlyTarget({ symbol, variant = 'full' }: { symbol: string; variant?: 'full' | 'compact' }) {
  const [data, setData] = useState<ProgressData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState<number | null>(null);
  const [tempTarget, setTempTarget] = useState<string>('');

  const fetchProgress = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/targets/monthly/progress?userId=default-user');

      if (!response.ok) {
        throw new Error('Failed to fetch progress');
      }

      const result = await response.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error fetching progress:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetTarget = async () => {
    if (!tempTarget || !data) return;

    try {
      const response = await fetch('/api/targets/monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'default-user',
          yearMonth: data.yearMonth,
          targetAmount: Number(tempTarget),
        }),
      });

      if (response.ok) {
        setEditingTarget(null);
        setTempTarget('');
        fetchProgress();
      }
    } catch (err) {
      console.error('Error setting target:', err);
    }
  };

  useEffect(() => {
    const loadEnvTarget = async () => {
      try {
        await fetch('/api/targets/monthly/load-env-target', {
          method: 'POST',
        });
      } catch (error) {
        console.error('Failed to load env target:', error);
      }
    };

    loadEnvTarget();
    fetchProgress();
  }, []);

  if (isLoading) {
    return (
      <div className={variant === 'compact' ? 'rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft backdrop-blur' : 'rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur'}>
        <p className="text-slate-400 text-xs">Loading...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={variant === 'compact' ? 'rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft backdrop-blur' : 'rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur'}>
        <p className="text-slate-400 text-xs">No data</p>
      </div>
    );
  }

  const monthName = new Date(data.yearMonth).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  const statusConfig = STATUS_CONFIG[data.status] || STATUS_CONFIG.no_target;

  if (variant === 'compact') {
    return (
      <div className="fixed top-6 right-6 w-72 z-50 rounded-xl border border-white/10 bg-white/5 p-4 shadow-soft backdrop-blur space-y-3 text-xs">
        {/* Header */}
        <div>
          <h3 className="font-semibold text-white">{monthName} Target</h3>
        </div>

        {!data.targetAmount && editingTarget === null && (
          <div className="space-y-2 py-2">
            <p className="text-slate-400">No target set</p>
            <button
              onClick={() => {
                setEditingTarget(0);
                setTempTarget('');
              }}
              className="w-full rounded border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
            >
              Set Target
            </button>
          </div>
        )}

        {data.targetAmount && (
          <>
            {/* Target */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Target:</span>
              <p
                className="font-semibold text-white hover:text-emerald-300 cursor-pointer"
                onClick={() => {
                  setEditingTarget(data.targetAmount!);
                  setTempTarget(data.targetAmount!.toString());
                }}
              >
                {formatCurrency(data.targetAmount)}
              </p>
            </div>

            {/* Achieved with inline progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-400">Achieved:</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{formatCurrency(data.actualPnl)}</span>
                  <span className="font-semibold text-slate-300">{data.progress.toFixed(0)}%</span>
                </div>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-slate-900/50 border border-white/10">
                <div
                  className={`h-full ${statusConfig.barColor} transition-all`}
                  style={{ width: `${Math.min(data.progress, 100)}%` }}
                />
              </div>
            </div>

            {/* Days info */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-400">Days passed:</span>
              <span className="font-semibold text-white">{data.daysPassed} / {data.daysInMonth}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Days left:</span>
              <span className="font-semibold text-white">{data.daysLeft}</span>
            </div>

            {/* Pace comparison */}
            <div className="space-y-1 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Current pace:</span>
                <span className="font-semibold text-emerald-300">{formatCurrency(data.currentDailyAvg)}/ngày</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Needed pace:</span>
                <div className="flex items-center gap-1">
                  <span className={`font-semibold ${data.dailyPaceNeeded > data.currentDailyAvg ? 'text-yellow-300' : 'text-emerald-300'}`}>
                    {formatCurrency(data.dailyPaceNeeded)}/ngày
                  </span>
                  {data.dailyPaceNeeded > data.currentDailyAvg && <span>⚠️</span>}
                </div>
              </div>
            </div>

            {/* Projection */}
            <div className="flex items-center justify-between pt-1 border-t border-white/10">
              <span className="text-slate-400">Projected:</span>
              <div className="flex items-center gap-2">
                <span className={`font-semibold ${data.projectedPnl >= (data.targetAmount || 0) ? 'text-emerald-300' : 'text-orange-300'}`}>
                  {formatCurrency(data.projectedPnl)}
                </span>
                {data.projectedPnl >= (data.targetAmount || 0) && (
                  <span className="text-slate-400">(đạt)</span>
                )}
                {data.projectedPnl >= (data.targetAmount || 0) * 0.8 && data.projectedPnl < (data.targetAmount || 0) && (
                  <span className="text-slate-400">(gần đạt)</span>
                )}
              </div>
            </div>

            {/* Best & Worst Days */}
            {(data.bestDay || data.worstDay) && (
              <div className="space-y-1 pt-1 border-t border-white/10">
                {data.bestDay && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Best day:</span>
                    <span className="font-semibold text-emerald-300">+{formatCurrency(data.bestDay.pnl)} ({data.bestDay.date})</span>
                  </div>
                )}
                {data.worstDay && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Worst day:</span>
                    <span className="font-semibold text-rose-300">{formatCurrency(data.worstDay.pnl)} ({data.worstDay.date})</span>
                  </div>
                )}
              </div>
            )}

            {editingTarget !== null && (
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <input
                  type="number"
                  value={tempTarget}
                  onChange={(e) => setTempTarget(e.target.value)}
                  className="flex-1 rounded border border-white/10 bg-slate-900/50 px-2 py-1 text-xs text-white"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSetTarget();
                    if (e.key === 'Escape') setEditingTarget(null);
                  }}
                  onBlur={handleSetTarget}
                  autoFocus
                />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-soft backdrop-blur">
      {/* Current Month Card */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">{monthName} Target</h2>
          <span className={`text-sm font-semibold ${statusConfig.color}`}>{statusConfig.label}</span>
        </div>

        <div className="space-y-4">
          {/* Target and Progress */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm text-slate-400">Target:</p>
              {editingTarget === null && data.targetAmount ? (
                <p
                  className="cursor-pointer font-semibold text-white hover:text-emerald-300"
                  onClick={() => {
                    setEditingTarget(data.targetAmount!);
                    setTempTarget(data.targetAmount!.toString());
                  }}
                >
                  {formatCurrency(data.targetAmount)}
                </p>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={tempTarget}
                    onChange={(e) => setTempTarget(e.target.value)}
                    className="w-24 rounded border border-white/10 bg-slate-900/50 px-2 py-1 text-sm text-white"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSetTarget();
                      if (e.key === 'Escape') setEditingTarget(null);
                    }}
                    onBlur={handleSetTarget}
                    autoFocus
                  />
                </div>
              )}
            </div>

            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm text-slate-400">Achieved:</p>
              <p className="font-semibold text-white">{formatCurrency(data.actualPnl)}</p>
            </div>

            {/* Progress Bar */}
            {data.targetAmount && (
              <div className="relative h-6 overflow-hidden rounded-lg bg-slate-900/50 border border-white/10">
                <div
                  className={`h-full ${statusConfig.barColor} transition-all`}
                  style={{ width: `${Math.min(data.progress, 100)}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                  {data.progress.toFixed(0)}%
                </div>
              </div>
            )}
          </div>

          {/* Days and Pace Info */}
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/10 bg-white/5 p-4">
            <div>
              <p className="text-xs text-slate-400 mb-1">Days Passed</p>
              <p className="text-lg font-semibold text-white">
                {data.daysPassed} / {data.daysInMonth}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Days Left</p>
              <p className="text-lg font-semibold text-white">{data.daysLeft}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Current Pace</p>
              <p className="text-sm font-semibold text-emerald-300">{formatCurrency(data.currentDailyAvg)}/day</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Needed Pace</p>
              <p className={`text-sm font-semibold ${data.dailyPaceNeeded > data.currentDailyAvg ? 'text-yellow-300' : 'text-emerald-300'}`}>
                {formatCurrency(data.dailyPaceNeeded)}/day
              </p>
            </div>
          </div>

          {/* Projection */}
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-400 mb-1">End-of-Month Projection</p>
            <p className={`text-2xl font-bold ${
              data.projectedPnl >= (data.targetAmount || 0) ? 'text-emerald-300' : 'text-orange-300'
            }`}>
              {formatCurrency(data.projectedPnl)}
            </p>
          </div>

          {/* Best/Worst Days */}
          {(data.bestDay || data.worstDay) && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              {data.bestDay && (
                <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 p-3">
                  <p className="text-xs text-slate-400 mb-1">Best Day</p>
                  <p className="font-mono font-semibold text-emerald-300">+{formatCurrency(data.bestDay.pnl)}</p>
                  <p className="text-xs text-slate-400">{data.bestDay.date}</p>
                </div>
              )}
              {data.worstDay && (
                <div className="rounded-lg border border-rose-400/20 bg-rose-500/10 p-3">
                  <p className="text-xs text-slate-400 mb-1">Worst Day</p>
                  <p className="font-mono font-semibold text-rose-300">{formatCurrency(data.worstDay.pnl)}</p>
                  <p className="text-xs text-slate-400">{data.worstDay.date}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* History Table */}
      {data.history.length > 0 && (
        <div>
          <p className="mb-3 text-xs uppercase tracking-wide text-slate-400 font-semibold">History</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-400">Month</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-slate-400">Target</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-slate-400">Actual</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-slate-400">Result</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((h) => (
                  <tr key={h.yearMonth} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-3 py-2 text-slate-300">{h.yearMonth}</td>
                    <td className="px-3 py-2 text-right font-mono text-slate-300">{formatCurrency(h.targetAmount)}</td>
                    <td className="px-3 py-2 text-right font-mono text-white font-semibold">
                      {formatCurrency(h.actualPnl)}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${
                      h.achieved ? 'text-emerald-300' : 'text-rose-300'
                    }`}>
                      {h.achieved ? '✅' : '❌'} {h.percentDiff > 0 ? '+' : ''}{h.percentDiff.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-rose-400/20 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}
    </section>
  );
}
