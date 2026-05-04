'use client';

import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { formatCurrency } from '@/lib/pnl';

interface BalanceCurveData {
  time: string;
  balance: number;
  dayProfit: number;
  dayFee: number;
  tradeCount: number;
}

interface BalanceCurveProps {
  symbol: string;
  initialBalance: number;
}

export function BalanceCurve({ symbol, initialBalance }: BalanceCurveProps) {
  const [data, setData] = useState<BalanceCurveData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [periodStartBalance, setPeriodStartBalance] = useState(initialBalance);
  const [finalBalance, setFinalBalance] = useState(initialBalance);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchBalanceCurve = async (start?: string, end?: string) => {
    try {
      setIsLoading(true);
      let url = `/api/transactions/balance-curve?symbol=${symbol}&userId=default-user&initialBalance=${initialBalance}`;
      if (start) url += `&startDate=${start}`;
      if (end) url += `&endDate=${end}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('Failed to fetch balance curve');
      }

      const result = await response.json();
      setData(result.data);
      setPeriodStartBalance(result.periodStartBalance || initialBalance);
      setFinalBalance(result.finalBalance);
    } catch (error) {
      console.error('Error fetching balance curve:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (symbol && initialBalance > 0) {
      fetchBalanceCurve(startDate, endDate);
    }
  }, [symbol, initialBalance, startDate, endDate]);

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
        <p className="text-slate-400">Loading balance curve...</p>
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

  const minBalance = Math.min(...data.map((d) => d.balance), initialBalance) * 0.95;
  const maxBalance = Math.max(...data.map((d) => d.balance), initialBalance) * 1.05;

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Balance Curve</p>
          <div className="flex items-center gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">From</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-white/10 bg-slate-900/50 px-3 py-2 text-xs text-white focus:border-emerald-400/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">To</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-white/10 bg-slate-900/50 px-3 py-2 text-xs text-white focus:border-emerald-400/50 focus:outline-none"
              />
            </div>
            {(startDate || endDate) && (
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="self-end rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-500 mb-1">Period Start {startDate ? `(${startDate})` : ''}</p>
            <p className="text-lg font-semibold text-white">{formatCurrency(periodStartBalance)}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-500 mb-1">Period End {endDate ? `(${endDate})` : '(now)'}</p>
            <p className={`text-lg font-semibold ${finalBalance >= periodStartBalance ? 'text-emerald-300' : 'text-rose-300'}`}>
              {formatCurrency(finalBalance)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-500 mb-1">Period P&L</p>
            <p className={`text-lg font-semibold ${finalBalance - periodStartBalance >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {formatCurrency(finalBalance - periodStartBalance)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-500 mb-1">Trades</p>
            <p className="text-lg font-semibold text-sky-300">
              {data.reduce((sum, d) => sum + d.tradeCount, 0)}
            </p>
          </div>
        </div>
      </div>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis
              dataKey="time"
              stroke="rgba(255,255,255,0.5)"
              style={{ fontSize: '12px' }}
            />
            <YAxis
              stroke="rgba(255,255,255,0.5)"
              style={{ fontSize: '12px' }}
              domain={[minBalance, maxBalance]}
              tickFormatter={(value) => `$${(value / 1000).toFixed(1)}k`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '8px',
                color: '#f1f5f9',
              }}
              formatter={(value: any) => formatCurrency(Number(value))}
              labelFormatter={(label) => `Date: ${label}`}
              content={({ active, payload }) => {
                if (active && payload && payload[0]) {
                  const data = payload[0].payload as BalanceCurveData;
                  return (
                    <div className="rounded-lg border border-white/20 bg-slate-900 p-3 text-sm">
                      <p className="text-white font-semibold">{data.time}</p>
                      <p className="text-emerald-300">Balance: {formatCurrency(data.balance)}</p>
                      <p className="text-sky-300">Daily P&L: {formatCurrency(data.dayProfit - data.dayFee)}</p>
                      <p className="text-slate-400">Trades: {data.tradeCount}</p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend wrapperStyle={{ paddingTop: '20px' }} />
            <ReferenceLine
              y={periodStartBalance}
              stroke="rgba(148, 163, 184, 0.5)"
              strokeDasharray="5 5"
              label={{
                value: `Period Start: ${formatCurrency(periodStartBalance)}`,
                position: 'right',
                fill: '#94a3b8',
                fontSize: 12,
              }}
            />
            <Line
              type="monotone"
              dataKey="balance"
              stroke="#34d399"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              name="Balance"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 text-xs text-slate-400">
        <p>📊 Total trades: {data.reduce((sum, d) => sum + d.tradeCount, 0)} | Period: {data[0]?.time} → {data[data.length - 1]?.time}</p>
      </div>
    </section>
  );
}
