'use client';

import { useEffect, useState } from 'react';
import { formatCurrency } from '@/lib/pnl';

interface DailyPnl {
  date: string;
  pnl: number;
  tradeCount: number;
  winRate: number;
}

interface PnlHeatmapProps {
  symbol: string;
  variant?: 'default' | 'compact';
}

interface Tooltip {
  date: string;
  pnl: number;
  tradeCount: number;
  winRate: number;
  x: number;
  y: number;
}

function getColor(pnl: number, maxAbsPnl: number): string {
  if (pnl === 0 || maxAbsPnl === 0) return '#1e293b'; // slate-900

  const intensity = Math.min(Math.abs(pnl) / maxAbsPnl, 1);

  if (pnl > 0) {
    // Green: dark → light
    const r = Math.round(20 + intensity * (52 - 20));
    const g = Math.round(83 + intensity * (211 - 83));
    const b = Math.round(45 + intensity * (153 - 45));
    return `rgb(${r},${g},${b})`;
  } else {
    // Red: dark → light
    const r = Math.round(76 + intensity * (251 - 76));
    const g = Math.round(5 + intensity * (113 - 5));
    const b = Math.round(25 + intensity * (133 - 25));
    return `rgb(${r},${g},${b})`;
  }
}

function CalendarMonth({
  year,
  month,
  data,
  maxAbsPnl,
  onCellHover,
}: {
  year: number;
  month: number;
  data: Map<string, DailyPnl>;
  maxAbsPnl: number;
  onCellHover: (tooltip: Tooltip | null, e?: React.MouseEvent) => void;
}) {
  const monthName = new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const firstDay = new Date(year, month, 1).getDay(); // 0 = Sunday
  const lastDay = new Date(year, month + 1, 0).getDate();

  const weeks: (DailyPnl | null)[][] = [];
  let currentWeek: (DailyPnl | null)[] = Array(firstDay).fill(null);

  for (let day = 1; day <= lastDay; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayData = data.get(dateStr) || null;

    currentWeek.push(dayData);

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  const adjustedDayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // Calculate month stats
  const monthData = Array.from(data.values()).filter((d) => d.date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`));
  const monthPnl = monthData.reduce((sum, d) => sum + d.pnl, 0);
  const monthTrades = monthData.reduce((sum, d) => sum + d.tradeCount, 0);
  const monthWinCount = monthData.filter((d) => d.pnl > 0).length;

  return (
    <div>
      {/* Month Header */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xl font-bold text-white">{monthName}</h3>
        <div className="flex items-center gap-4 text-sm">
          <div>
            <span className="text-slate-400">Trades:</span>{' '}
            <span className="text-white font-semibold">{monthTrades}</span>
          </div>
          <div>
            <span className="text-slate-400">Win Days:</span>{' '}
            <span className="text-emerald-300 font-semibold">{monthWinCount}</span>
          </div>
          <div>
            <span className="text-slate-400">PnL:</span>{' '}
            <span className={`font-semibold ${monthPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {formatCurrency(monthPnl)}
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {/* Day labels */}
        {adjustedDayLabels.map((label) => (
          <div key={label} className="text-center text-xs font-semibold text-slate-400 py-2">
            {label}
          </div>
        ))}

        {/* Calendar cells */}
        {weeks.map((week, weekIdx) =>
          week.map((dayData, dayIdx) => {
            const day = weekIdx * 7 + dayIdx + 1 - firstDay;
            const isCurrentMonth = day >= 1 && day <= lastDay;

            return (
              <button
                key={`${weekIdx}-${dayIdx}`}
                className="aspect-square rounded-lg border border-white/10 transition-all hover:border-white/30 hover:shadow-lg"
                style={{
                  backgroundColor: dayData ? getColor(dayData.pnl, maxAbsPnl) : 'transparent',
                  cursor: dayData ? 'pointer' : 'default',
                }}
                onMouseEnter={(e) => {
                  if (dayData) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    onCellHover({
                      date: dayData.date,
                      pnl: dayData.pnl,
                      tradeCount: dayData.tradeCount,
                      winRate: dayData.winRate,
                      x: rect.right + 8,
                      y: rect.top,
                    });
                  }
                }}
                onMouseLeave={() => onCellHover(null)}
              >
                {isCurrentMonth && (
                  <span className="text-xs font-semibold text-white/70">{day}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function PnlHeatmap({ symbol, variant = 'default' }: PnlHeatmapProps) {
  const [data, setData] = useState<DailyPnl[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());

  const fetchDailyPnl = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/transactions/daily-pnl?symbol=${symbol}&userId=default-user`);

      if (!response.ok) {
        throw new Error('Failed to fetch daily PnL');
      }

      const result = await response.json();
      setData(result.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error fetching daily PnL:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (symbol) {
      fetchDailyPnl();
    }
  }, [symbol]);

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
        <p className="text-slate-400">Loading heatmap...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
        <p className="text-slate-400">No trade data available</p>
      </div>
    );
  }

  const dataMap = new Map(data.map((d) => [d.date, d]));
  const maxAbsPnl = Math.max(...data.map((d) => Math.abs(d.pnl)), 1);

  const totalPnl = data.reduce((sum, d) => sum + d.pnl, 0);
  const totalTrades = data.reduce((sum, d) => sum + d.tradeCount, 0);
  const winDays = data.filter((d) => d.pnl > 0).length;

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  const monthYearStr = new Date(selectedYear, selectedMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const isCompact = variant === 'compact';

  if (isCompact) {
    return (
      <div className="fixed bottom-20 left-6 w-72 z-50">
        <section className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft backdrop-blur">
          {/* Header */}
          <div className="mb-4">
            <p className="mb-1 text-[10px] uppercase tracking-[0.24em] text-slate-400">PnL Heatmap</p>
          </div>

          {/* Month Navigation */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <button
              onClick={handlePrevMonth}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition"
            >
              ← Prev
            </button>
            <h2 className="text-sm font-bold text-white">{monthYearStr}</h2>
            <button
              onClick={handleNextMonth}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition"
            >
              Next →
            </button>
          </div>

          {/* Calendar */}
          <CalendarMonth
            year={selectedYear}
            month={selectedMonth}
            data={dataMap}
            maxAbsPnl={maxAbsPnl}
            onCellHover={setTooltip}
          />

          {/* Tooltip */}
          {tooltip && (
            <div
              className="fixed bg-slate-900 border border-white/20 rounded-lg p-3 text-sm shadow-lg z-50 pointer-events-none"
              style={{
                left: `${tooltip.x}px`,
                top: `${tooltip.y}px`,
                maxWidth: '220px',
              }}
            >
              <p className="text-white font-semibold mb-1">{tooltip.date}</p>
              <p className={tooltip.pnl >= 0 ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                {formatCurrency(tooltip.pnl)}
              </p>
              <p className="text-slate-300 text-xs mt-1">
                {tooltip.tradeCount} {tooltip.tradeCount === 1 ? 'trade' : 'trades'}
                {tooltip.tradeCount > 0 && ` • ${(tooltip.winRate * 100).toFixed(0)}% win rate`}
              </p>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-soft backdrop-blur relative">
      {/* Header */}
      <div className="mb-8">
        <p className="mb-1 text-xs uppercase tracking-[0.28em] text-slate-400">PnL Heatmap</p>
      </div>

      {/* Month Navigation */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={handlePrevMonth}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 transition"
        >
          ← Previous
        </button>
        <h2 className="text-xl font-bold text-white">{monthYearStr}</h2>
        <button
          onClick={handleNextMonth}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 transition"
        >
          Next →
        </button>
      </div>

      {/* Calendar */}
      <CalendarMonth
        year={selectedYear}
        month={selectedMonth}
        data={dataMap}
        maxAbsPnl={maxAbsPnl}
        onCellHover={setTooltip}
      />

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed bg-slate-900 border border-white/20 rounded-lg p-3 text-sm shadow-lg z-50 pointer-events-none"
          style={{
            left: `${tooltip.x}px`,
            top: `${tooltip.y}px`,
            maxWidth: '220px',
          }}
        >
          <p className="text-white font-semibold mb-1">{tooltip.date}</p>
          <p className={tooltip.pnl >= 0 ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
            {formatCurrency(tooltip.pnl)}
          </p>
          <p className="text-slate-300 text-xs mt-1">
            {tooltip.tradeCount} {tooltip.tradeCount === 1 ? 'trade' : 'trades'}
            {tooltip.tradeCount > 0 && ` • ${(tooltip.winRate * 100).toFixed(0)}% win rate`}
          </p>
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
