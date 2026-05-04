'use client';

import { useState, useEffect } from 'react';
import { MexcDailyPnL } from '@/lib/mexc';
import { formatCurrency } from '@/lib/pnl';

import { MexcTrade } from '@/lib/mexc';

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

interface MexcTradesPanelProps {
  fetchedTrades: MexcTrade[];
  isFetching: boolean;
  fetchError: string | null;
  tradeMode: 'spot' | 'futures';
  onFetchTrades: (symbol: string, lookbackDays: number) => void;
  onDismissError: () => void;
  onTradeModeSwitched: (mode: 'spot' | 'futures') => void;
  onStatsUpdate?: (stats: PnLStats | null) => void;
}

export function MexcTradesPanel({
  fetchedTrades,
  isFetching,
  fetchError,
  tradeMode,
  onFetchTrades,
  onDismissError,
  onTradeModeSwitched,
  onStatsUpdate,
}: MexcTradesPanelProps) {
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [lookbackDays, setLookbackDays] = useState('30');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [allTimeStats, setAllTimeStats] = useState<PnLStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  // Fetch all-time stats when symbol changes
  useEffect(() => {
    const fetchStats = async () => {
      setIsLoadingStats(true);
      try {
        const displaySymbol = symbol.includes('_') ? symbol : symbol.replace(/USDT$/, '_USDT');
        const response = await fetch(`/api/transactions/stats?symbol=${displaySymbol}&userId=default-user`);
        const data = await response.json();
        if (response.ok && data.totalTransactions > 0) {
          setAllTimeStats(data);
          onStatsUpdate?.(data);
        } else {
          setAllTimeStats(null);
          onStatsUpdate?.(null);
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
        setAllTimeStats(null);
        onStatsUpdate?.(null);
      } finally {
        setIsLoadingStats(false);
      }
    };

    fetchStats();
  }, [symbol, onStatsUpdate]);

  const handleFetch = () => {
    onFetchTrades(symbol, Number(lookbackDays));
  };

  const handleModeSwitch = (mode: 'spot' | 'futures') => {
    if (mode !== tradeMode) {
      onTradeModeSwitched(mode);
    }
  };

  const handleSaveToDb = async () => {
    setIsSaving(true);
    setSaveMessage(null);

    try {
      // Filter close taker orders
      const closeOrders = fetchedTrades.filter((t) => !t.isMaker && (t.side === 2 || t.side === 4));

      if (closeOrders.length === 0) {
        setSaveMessage({ type: 'error', text: 'No close taker orders to save' });
        setIsSaving(false);
        return;
      }

      const response = await fetch('/api/transactions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'default-user', // TODO: Replace with actual user ID
          symbol: symbol.includes('_') ? symbol : symbol.replace(/USDT$/, '_USDT'),
          mode: tradeMode,
          trades: fetchedTrades,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setSaveMessage({ type: 'error', text: result.error || 'Failed to save' });
      } else {
        setSaveMessage({
          type: 'success',
          text: `Saved ${result.saved} new transactions (${result.duplicates} duplicates skipped)`,
        });
        // Refresh stats after successful save
        const displaySymbol = symbol.includes('_') ? symbol : symbol.replace(/USDT$/, '_USDT');
        const statsResponse = await fetch(`/api/transactions/stats?symbol=${displaySymbol}&userId=default-user`);
        const statsData = await statsResponse.json();
        if (statsResponse.ok && statsData.totalTransactions > 0) {
          setAllTimeStats(statsData);
          onStatsUpdate?.(statsData);
        }
      }
    } catch (error) {
      setSaveMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to save transactions',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <p className="text-xs uppercase tracking-[0.28em] text-slate-400 mb-4">Trade History</p>

      {fetchError && (
        <div className="mb-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 flex items-start justify-between">
          <p className="text-xs text-rose-200">{fetchError}</p>
          <button
            onClick={onDismissError}
            className="text-xs text-rose-300 hover:text-rose-200"
          >
            ✕
          </button>
        </div>
      )}

      {saveMessage && (
        <div
          className={`mb-4 rounded-2xl border p-4 flex items-start justify-between ${
            saveMessage.type === 'success'
              ? 'border-emerald-400/20 bg-emerald-500/10'
              : 'border-rose-400/20 bg-rose-500/10'
          }`}
        >
          <p className={`text-xs ${saveMessage.type === 'success' ? 'text-emerald-200' : 'text-rose-200'}`}>
            {saveMessage.text}
          </p>
          <button
            onClick={() => setSaveMessage(null)}
            className={`text-xs ${saveMessage.type === 'success' ? 'text-emerald-300 hover:text-emerald-200' : 'text-rose-300 hover:text-rose-200'}`}
          >
            ✕
          </button>
        </div>
      )}

      <div className="mb-4 flex gap-2">
        <button
          onClick={() => handleModeSwitch('spot')}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
            tradeMode === 'spot'
              ? 'border-emerald-400/20 bg-emerald-500/20 text-emerald-200'
              : 'border border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
          }`}
        >
          Spot
        </button>
        <button
          onClick={() => handleModeSwitch('futures')}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
            tradeMode === 'futures'
              ? 'border-emerald-400/20 bg-emerald-500/20 text-emerald-200'
              : 'border border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
          }`}
        >
          Futures
        </button>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2">Symbol</label>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            placeholder="BTCUSDT"
            className="w-full rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2">Lookback</label>
          <select
            value={lookbackDays}
            onChange={(e) => setLookbackDays(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2 text-sm text-white transition focus:border-emerald-400/50 focus:outline-none"
          >
            <option value="7">7 days</option>
            <option value="14">14 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
          </select>
        </div>

        <div className="flex items-end gap-3">
          <button
            onClick={handleFetch}
            disabled={isFetching}
            className="flex-1 rounded-2xl border border-white/10 bg-emerald-500/20 px-4 py-2 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isFetching ? 'Fetching...' : 'Fetch Trades'}
          </button>
          <button
            onClick={handleSaveToDb}
            disabled={isSaving || fetchedTrades.length === 0}
            className="flex-1 rounded-2xl border border-blue-400/20 bg-blue-500/20 px-4 py-2 text-sm font-medium text-blue-200 transition hover:bg-blue-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSaving ? 'Saving...' : 'Save to DB'}
          </button>
        </div>
      </div>


      {(() => {
        // Filter: Taker + Close Orders (side 2 = Close Short, side 4 = Close Long)
        const closeTakerTrades = fetchedTrades.filter((t) => !t.isMaker && (t.side === 2 || t.side === 4));

        // Calculate stats
        const totalProfit = closeTakerTrades.reduce((sum, t) => sum + (t.profit || 0), 0);
        const totalCommission = closeTakerTrades.reduce((sum, t) => sum + Number(t.commission), 0);
        const closeShortTrades = closeTakerTrades.filter((t) => t.side === 2); // Close Short
        const closeLongTrades = closeTakerTrades.filter((t) => t.side === 4); // Close Long
        const profitableTrades = closeTakerTrades.filter((t) => (t.profit || 0) > 0);
        const winRate = closeTakerTrades.length > 0 ? ((profitableTrades.length / closeTakerTrades.length) * 100).toFixed(1) : '0';
        const avgProfit = closeTakerTrades.length > 0 ? (totalProfit / closeTakerTrades.length).toFixed(4) : '0';

        return closeTakerTrades.length > 0 ? (
          <div className="mb-8">
            {/* Stats Cards */}
            <div className="mb-8 grid gap-4 md:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Total PnL</p>
                <p className={`text-2xl font-semibold ${totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {formatCurrency(totalProfit)}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Total Commission</p>
                <p className="text-2xl font-semibold text-slate-200">{formatCurrency(totalCommission)}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Win Rate</p>
                <p className="text-2xl font-semibold text-emerald-300">{winRate}%</p>
                <p className="text-xs text-slate-400 mt-1">{profitableTrades.length}/{closeTakerTrades.length} trades</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Avg Profit</p>
                <p className="text-2xl font-semibold text-slate-200">{formatCurrency(Number(avgProfit))}</p>
              </div>
            </div>

            {/* Trades Detail */}
            <div className="mb-4 text-sm text-slate-400">
              <span>Close Short: {closeShortTrades.length}</span>
              <span className="mx-3">•</span>
              <span>Close Long: {closeLongTrades.length}</span>
              <span className="mx-3">•</span>
              <span>Total: {closeTakerTrades.length} closes</span>
            </div>

            <h3 className="mb-4 text-lg font-semibold text-white">Close Taker Orders</h3>
            <div className="mb-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-3 py-3 text-left text-xs font-medium text-slate-400">ID</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-slate-400">Time</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-slate-400">Side</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-400">Qty</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-400">Price</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-400">Commission</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-400">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {closeTakerTrades.map((trade) => {
                    const sideLabel = trade.side === 2 ? 'Close Short' : trade.side === 4 ? 'Close Long' : 'Unknown';
                    const isBuy = trade.side === 2; // Close Short = Buy, Close Long = Sell
                    return (
                      <tr key={trade.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-3 text-sm font-mono text-slate-300">{trade.id.substring(0, 8)}</td>
                        <td className="px-3 py-3 text-sm text-slate-300">
                          {new Date(trade.time).toLocaleString('en-CA')}
                        </td>
                        <td className="px-3 py-3 text-sm">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-medium ${
                              isBuy ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
                            }`}
                          >
                            {sideLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right text-sm text-slate-300">{Number(trade.qty).toFixed(4)}</td>
                        <td className="px-3 py-3 text-right text-sm text-slate-300">${Number(trade.price).toFixed(2)}</td>
                        <td className="px-3 py-3 text-right text-sm text-slate-300">
                          {formatCurrency(Number(trade.commission))}
                        </td>
                        <td
                          className={`px-3 py-3 text-right text-sm font-medium ${
                            (trade.profit || 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {formatCurrency(trade.profit || 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null;
      })()}

    </div>
  );
}
