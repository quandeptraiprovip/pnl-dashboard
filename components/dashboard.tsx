'use client';

import { useEffect, useMemo, useState } from 'react';

import { EquityChart } from '@/components/equity-chart';
import { HistoryTable } from '@/components/history-table';
import { PnlForm } from '@/components/pnl-form';
import { StatsCards } from '@/components/stats-cards';
import { MexcSettingsPanel } from '@/components/mexc-settings';
import { MexcTradesPanel } from '@/components/mexc-trades-panel';
import { MexcNotification, Notification } from '@/components/mexc-notification';
import { PnLStatsHeader } from '@/components/pnl-stats-header';
import { BalanceCurve } from '@/components/balance-curve';
import { OpenPositions } from '@/components/open-positions';
import { PnlHeatmap } from '@/components/pnl-heatmap';
import { MonthlyTarget } from '@/components/monthly-target';
import { createCsv, calculateMetrics, formatCurrency, LedgerState } from '@/lib/pnl';
import { usePnlStore } from '@/hooks/use-pnl-store';
import { useMexcStore } from '@/hooks/use-mexc-store';
import { MexcCredentials } from '@/lib/mexc';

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

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function Dashboard() {
  const { state, isHydrated, setInitialBalance, addEntry, resetAll } = usePnlStore();
  const mexcStore = useMexcStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [pnlStats, setPnlStats] = useState<PnLStats | null>(null);
  const [isUpdatingStats, setIsUpdatingStats] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [profitTarget, setProfitTarget] = useState(20);

  const metrics = useMemo(() => {
    if (state.initialBalance === null) {
      return null;
    }

    return calculateMetrics(state.initialBalance, state.entries);
  }, [state]);

  const chartData = useMemo(
    () => state.entries.map((entry) => ({ date: entry.date, balance: entry.balance })),
    [state.entries],
  );

  // Load credentials from .env on mount
  useEffect(() => {
    const loadEnvCredentials = async () => {
      try {
        const response = await fetch('/api/mexc/load-env-credentials', {
          method: 'POST',
        });

        if (response.ok) {
          console.log('✅ Credentials loaded from .env');
          // Wait a moment for cookies to be set
          setTimeout(() => {
            fetchAndSetBalance();
          }, 500);
        }
      } catch (error) {
        console.error('Failed to load env credentials:', error);
      }
    };

    loadEnvCredentials();
  }, []);

  useEffect(() => {
    if (!mexcStore.isConnected || !mexcStore.isHydrated) return;

    const teardown = mexcStore.startWebSocket((trade) => {
      const notification: Notification = {
        id: `${trade.id}-${Date.now()}`,
        symbol: trade.symbol,
        side: trade.isBuyer ? 'BUY' : 'SELL',
        qty: trade.qty,
        price: trade.price,
        value: Number(trade.quoteQty),
        timestamp: Date.now(),
      };
      setNotifications((prev) => [notification, ...prev].slice(0, 5));
    });

    return teardown;
  }, [mexcStore.isConnected, mexcStore.isHydrated]);

  function handleSubmitEntry(entry: { date: string; pnl: number }) {
    addEntry({
      id: crypto.randomUUID(),
      date: entry.date,
      pnl: entry.pnl,
    });
  }

  function handleMexcSave(creds: MexcCredentials) {
    mexcStore.saveCredentials(creds);
  }

  function handleMexcFetch(symbol: string, lookbackDays: number) {
    mexcStore.fetchTrades(symbol, lookbackDays);
  }

  function handleMexcAdd(date: string, pnl: number, symbol: string) {
    addEntry({
      id: crypto.randomUUID(),
      date,
      pnl,
    });
  }

  function dismissNotification(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  async function fetchAndSetBalance() {
    try {
      // Store credentials first
      const credentialsStr = localStorage.getItem('mexc-credentials-v1');
      if (!credentialsStr) {
        console.error('❌ No credentials found');
        return;
      }

      const credentials = JSON.parse(credentialsStr);

      // Store in secure httpOnly cookies
      await fetch('/api/mexc/store-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: credentials.apiKey,
          apiSecret: credentials.apiSecret,
        }),
      });

      // Fetch balance
      const balanceResponse = await fetch('/api/mexc/account-balance?mode=futures');
      if (!balanceResponse.ok) {
        let errorMessage = `HTTP ${balanceResponse.status}`;
        try {
          const errorData = await balanceResponse.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          // Response wasn't JSON, use status text
          errorMessage = balanceResponse.statusText || errorMessage;
        }
        console.error('❌ Balance fetch error:', errorMessage);
        return;
      }

      const data = await balanceResponse.json();
      console.log('✅ Balance fetched:', data.balance);

      // Auto-set initial balance
      if (data.balance > 0 && state.initialBalance === null) {
        setInitialBalance(data.balance);
      }
    } catch (error) {
      console.error('❌ Error fetching balance:', error);
    }
  }

  async function handleUpdateStats() {
    if (!pnlStats) return;

    setIsUpdatingStats(true);
    setUpdateMessage(null);

    try {
      // Get MEXC credentials from localStorage
      const credentialsStr = localStorage.getItem('mexc-credentials-v1');
      if (!credentialsStr) {
        setUpdateMessage({ type: 'error', text: 'MEXC credentials not found' });
        setIsUpdatingStats(false);
        return;
      }

      const credentials = JSON.parse(credentialsStr);

      // Fetch futures trades for 30 days
      const displaySymbol = pnlStats.symbol.includes('_') ? pnlStats.symbol : pnlStats.symbol.replace(/USDT$/, '_USDT');

      console.log('📊 Fetching 30-day futures trades for', displaySymbol);
      const tradesResponse = await fetch(
        `/api/mexc/trades?symbol=${displaySymbol}&lookbackDays=30&mode=futures`,
        {
          headers: {
            'x-mexc-api-key': credentials.apiKey,
            'x-mexc-api-secret': credentials.apiSecret,
          },
        },
      );

      if (!tradesResponse.ok) {
        const error = await tradesResponse.json();
        throw new Error(error.error || 'Failed to fetch trades');
      }

      const tradesData = await tradesResponse.json();
      const trades = tradesData.trades || [];
      console.log('✅ Fetched', trades.length, 'trades');

      // Save trades to DB
      console.log('💾 Saving transactions...');
      const saveResponse = await fetch('/api/transactions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'default-user',
          symbol: displaySymbol,
          mode: 'futures',
          trades,
        }),
      });

      const saveResult = await saveResponse.json();

      if (!saveResponse.ok) {
        throw new Error(saveResult.error || 'Failed to save transactions');
      }

      console.log('✅ Save result:', saveResult);

      // Refresh stats after successful save
      const statsResponse = await fetch(`/api/transactions/stats?symbol=${displaySymbol}&userId=default-user`);
      const statsData = await statsResponse.json();
      if (statsResponse.ok && statsData.totalTransactions > 0) {
        setPnlStats(statsData);
      }

      // Show success message
      setUpdateMessage({
        type: 'success',
        text: `✅ Updated! ${saveResult.saved} new transactions saved, ${saveResult.duplicates} duplicates skipped`,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('❌ Update error:', errorMsg);
      setUpdateMessage({
        type: 'error',
        text: `❌ ${errorMsg}`,
      });
    } finally {
      setIsUpdatingStats(false);
    }
  }

  function handleExport() {
    if (!state.entries.length) {
      return;
    }

    const csv = createCsv(state.entries);
    downloadCsv(`pnl-history-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }

  if (!isHydrated) {
    return (
      <main className="min-h-screen bg-[#050816] text-white">
        <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm text-slate-400">Loading dashboard...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050816] text-white">
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .dashboard-bg * {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
      <div className="dashboard-bg absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_rgba(52,211,153,0.16),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(59,130,246,0.18),_transparent_30%),linear-gradient(180deg,_#050816_0%,_#09101f_100%)]" />
      <div className="dashboard-bg absolute inset-x-0 top-0 -z-10 h-64 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.05),transparent)] opacity-30" />

      {/* Fixed Sidebars - Only on desktop (md and above) */}
      <div className="hidden lg:block">
        {pnlStats && <PnlHeatmap symbol={pnlStats.symbol} variant="compact" />}
        {pnlStats && <MonthlyTarget symbol={pnlStats.symbol} variant="compact" />}
        {mexcStore.isConnected && (
          <OpenPositions profitTarget={profitTarget} onProfitTargetChange={setProfitTarget} variant="compact" />
        )}
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">

        <header className="mb-8 flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-emerald-300/80">Capital management</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">PnL dashboard</h1>
          </div>
        </header>

        {/* PnL Stats Header - All-Time Performance */}
        {pnlStats && <PnLStatsHeader stats={pnlStats} onUpdate={handleUpdateStats} isUpdating={isUpdatingStats} />}

        {updateMessage && (
          <div
            className={`rounded-2xl border p-4 flex items-start justify-between ${
              updateMessage.type === 'success'
                ? 'border-emerald-400/20 bg-emerald-500/10'
                : 'border-rose-400/20 bg-rose-500/10'
            }`}
          >
            <p className={`text-sm ${updateMessage.type === 'success' ? 'text-emerald-200' : 'text-rose-200'}`}>
              {updateMessage.text}
            </p>
            <button
              onClick={() => setUpdateMessage(null)}
              aria-label="Dismiss message"
              className={`text-sm focus-visible:ring-2 focus-visible:ring-offset-2 rounded ${updateMessage.type === 'success' ? 'text-emerald-300 hover:text-emerald-200 focus-visible:ring-emerald-300' : 'text-rose-300 hover:text-rose-200 focus-visible:ring-rose-300'}`}
            >
              ×
            </button>
          </div>
        )}

        <div className="grid gap-6">
          {metrics && (
            <div className="rounded-3xl border-2 border-emerald-400/30 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-8 shadow-soft backdrop-blur">
              <p className="text-xs uppercase tracking-[0.28em] text-emerald-400/80 mb-2">Your current balance</p>
              <p className="text-5xl font-bold text-emerald-300">{formatCurrency(metrics.currentBalance)}</p>
              <p className="mt-3 text-sm text-slate-400">
                Initial: {formatCurrency(state.initialBalance ?? 0)} • Total P&L: <span className={metrics.totalPnL >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{formatCurrency(metrics.totalPnL)}</span>
              </p>
            </div>
          )}
          {metrics ? <StatsCards metrics={metrics} /> : null}
          {state.initialBalance === null && (
            <PnlForm
              hasInitialBalance={state.initialBalance !== null}
              onSubmitEntry={handleSubmitEntry}
              onSetInitialBalance={setInitialBalance}
            />
          )}

          {pnlStats && state.initialBalance && (
            <BalanceCurve symbol={pnlStats.symbol} initialBalance={state.initialBalance} />
          )}

          {/* Mobile-only sidebar content */}
          <div className="lg:hidden space-y-4">
            {pnlStats && <PnlHeatmap symbol={pnlStats.symbol} variant="default" />}
            {pnlStats && <MonthlyTarget symbol={pnlStats.symbol} variant="full" />}
            {mexcStore.isConnected && (
              <OpenPositions profitTarget={profitTarget} onProfitTargetChange={setProfitTarget} variant="full" />
            )}
          </div>

          <section>
            <p className="text-xs uppercase tracking-[0.28em] text-emerald-300/80 mb-4">MEXC Exchange</p>
            <div className="grid gap-4">
              <MexcSettingsPanel
                isConnected={mexcStore.isConnected}
                apiKeyPrefix={mexcStore.credentials?.apiKey.slice(0, 8)}
                onSave={handleMexcSave}
                onDisconnect={mexcStore.clearCredentials}
                onSaveComplete={fetchAndSetBalance}
              />
              {mexcStore.isConnected && (
                <MexcTradesPanel
                  fetchedTrades={mexcStore.fetchedTrades}
                  isFetching={mexcStore.isFetching}
                  fetchError={mexcStore.fetchError}
                  tradeMode={mexcStore.tradeMode}
                  onFetchTrades={handleMexcFetch}
                  onDismissError={mexcStore.dismissError}
                  onTradeModeSwitched={mexcStore.setTradeMode}
                  onStatsUpdate={setPnlStats}
                />
              )}
            </div>
          </section>

          
        </div>
      </div>

      <MexcNotification notifications={notifications} onDismiss={dismissNotification} />
    </main>
  );
}
