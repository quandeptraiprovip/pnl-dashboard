'use client';

import { useEffect, useState } from 'react';
import { formatCurrency } from '@/lib/pnl';

interface OpenPosition {
  symbol: string;
  side: 'Long' | 'Short';
  size: number;
  entryPrice: number;
  markPrice: number;
  unrealizedPnl: number;
  initialMargin: number;
  leverage: number;
  liquidatePrice: number;
  openTime: number;
}

interface OpenPositionsProps {
  profitTarget?: number;
  onProfitTargetChange?: (value: number) => void;
}

function getTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
}

function getAlerts(pos: OpenPosition, profitTarget: number) {
  const roe = pos.initialMargin > 0 ? (pos.unrealizedPnl / pos.initialMargin) * 100 : 0;
  const liqDistance = pos.markPrice > 0 ? Math.abs(pos.markPrice - pos.liquidatePrice) / pos.markPrice : 1;

  return {
    nearLiquidation: liqDistance < 0.1,
    largeLoss: roe < -20,
    profitTargetHit: roe >= profitTarget,
    roe,
  };
}

function PositionCard({ position, profitTarget }: { position: OpenPosition; profitTarget: number }) {
  const alerts = getAlerts(position, profitTarget);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 hover:bg-white/10 transition">
      {/* Header with symbol, side, leverage, and alerts */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <p className="font-mono font-semibold text-white">{position.symbol}</p>
          <span className={`rounded-full px-2 py-1 text-xs font-medium ${
            position.side === 'Long' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
          }`}>
            {position.side}
          </span>
          <span className="text-xs font-medium text-blue-300">x{position.leverage}</span>
        </div>
        <div className="flex items-center gap-1">
          {alerts.nearLiquidation && <span title="Near Liquidation">🔴</span>}
          {alerts.largeLoss && <span title="Large Loss">🟡</span>}
          {alerts.profitTargetHit && <span title="Profit Target Hit">🟢</span>}
        </div>
      </div>

      {/* Position details grid */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs text-slate-400 mb-0.5">Size</p>
          <p className="text-white font-mono">{position.size.toFixed(4)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-0.5">Entry Price</p>
          <p className="text-white font-mono">${position.entryPrice.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-0.5">Mark Price</p>
          <p className="text-white font-mono">${position.markPrice.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-0.5">Margin</p>
          <p className="text-white font-mono">${position.initialMargin.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-0.5">Unrealized PnL</p>
          <p className={`font-mono font-semibold ${
            position.unrealizedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
          }`}>
            {formatCurrency(position.unrealizedPnl)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-0.5">ROE</p>
          <p className={`font-mono font-semibold ${
            alerts.roe >= 0 ? 'text-emerald-300' : 'text-rose-300'
          }`}>
            {alerts.roe.toFixed(2)}%
          </p>
        </div>
        <div className="col-span-2">
          <p className="text-xs text-slate-400 mb-0.5">Liquidation Price</p>
          <p className={`font-mono ${alerts.nearLiquidation ? 'text-rose-400 font-semibold' : 'text-slate-300'}`}>
            ${position.liquidatePrice.toFixed(2)} {alerts.nearLiquidation && '⚠️'}
          </p>
        </div>
        <div className="col-span-2">
          <p className="text-xs text-slate-400">{getTimeAgo(position.openTime)}</p>
        </div>
      </div>
    </div>
  );
}

interface OpenPositionsDisplayProps extends OpenPositionsProps {
  variant?: 'full' | 'compact';
}

export function OpenPositions({ profitTarget = 20, onProfitTargetChange, variant = 'full' }: OpenPositionsDisplayProps) {
  const [positions, setPositions] = useState<OpenPosition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState(profitTarget);

  const fetchPositions = async () => {
    try {
      console.log('🔍 [client] Fetching positions...');
      setError(null);
      const response = await fetch('/api/mexc/positions');

      console.log('🔍 [client] Positions response status:', response.status, response.statusText);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
          console.error('🔍 [client] Error data:', errorData);
        } catch (parseErr) {
          errorMessage = response.statusText || errorMessage;
          console.error('🔍 [client] Error parsing response:', parseErr);
        }
        console.error('❌ [client] Positions fetch failed:', errorMessage);
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log('📊 [client] Positions data:', data);
      console.log('📊 [client] Found', data.positions?.length || 0, 'positions');
      setPositions(data.positions ?? []);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      console.error('❌ [client] Error fetching positions:', errorMsg, err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPositions();

    const intervalId = setInterval(fetchPositions, 5000);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    onProfitTargetChange?.(target);
  }, [target, onProfitTargetChange]);

  const totalUnrealizedPnl = positions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  const totalMargin = positions.reduce((sum, p) => sum + p.initialMargin, 0);

  if (variant === 'compact') {
    return (
      <div className="fixed bottom-20 right-6 w-80 max-h-96 overflow-y-auto rounded-2xl border border-white/10 bg-white/5 p-4 shadow-lg backdrop-blur z-40">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
          <p className="text-xs uppercase tracking-wide font-semibold text-slate-300">Positions</p>
          <button
            onClick={fetchPositions}
            disabled={isLoading}
            className="text-xs px-2 py-1 rounded border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 transition"
          >
            {isLoading ? '⟳' : '↻'}
          </button>
        </div>

        {isLoading && positions.length === 0 ? (
          <p className="text-xs text-slate-400">Loading...</p>
        ) : positions.length === 0 ? (
          <p className="text-xs text-slate-400">No positions</p>
        ) : (
          <>
            {/* Summary */}
            <div className="mb-3 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Positions:</span>
                <span className="text-white font-mono">{positions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">PnL:</span>
                <span className={`font-mono font-semibold ${
                  totalUnrealizedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}>
                  {formatCurrency(totalUnrealizedPnl)}
                </span>
              </div>
            </div>

            {/* Positions list */}
            <div className="space-y-2">
              {positions.map((position) => {
                const alerts = getAlerts(position, target);
                return (
                  <div
                    key={`${position.symbol}-${position.side}`}
                    className="rounded-lg border border-white/10 bg-white/5 p-2 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-semibold text-white">{position.symbol}</span>
                      <div className="flex items-center gap-1">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                          position.side === 'Long' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
                        }`}>
                          {position.side}
                        </span>
                        <span className="text-blue-300">x{position.leverage}</span>
                      </div>
                    </div>
                    <div className="space-y-0.5 text-slate-300">
                      <div className="flex justify-between">
                        <span>Size:</span>
                        <span className="font-mono">{position.size.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Entry:</span>
                        <span className="font-mono">${position.entryPrice.toFixed(0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Mark:</span>
                        <span className="font-mono">${position.markPrice.toFixed(0)}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-white/10">
                        <span>PnL:</span>
                        <span className={`font-mono font-semibold ${
                          position.unrealizedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}>
                          {formatCurrency(position.unrealizedPnl)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>ROE:</span>
                        <span className={`font-mono font-semibold ${
                          alerts.roe >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}>
                          {alerts.roe.toFixed(1)}%
                        </span>
                      </div>
                      {alerts.nearLiquidation && (
                        <div className="text-rose-400 font-semibold">🔴 Liq: ${position.liquidatePrice.toFixed(0)}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {error && (
          <div className="mt-3 text-xs text-rose-300 border-t border-white/10 pt-2">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Open Positions</p>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400">Profit Target:</label>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="w-16 rounded-lg border border-white/10 bg-slate-900/50 px-2 py-1 text-xs text-white focus:border-emerald-400/50 focus:outline-none"
            />
            <span className="text-xs text-slate-400">%</span>
          </div>
          <button
            onClick={fetchPositions}
            disabled={isLoading}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 transition"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 flex items-start justify-between">
          <p className="text-xs text-rose-200">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-xs text-rose-300 hover:text-rose-200 transition"
          >
            ✕
          </button>
        </div>
      )}

      {positions.length === 0 ? (
        <p className="text-sm text-slate-400">No open positions.</p>
      ) : (
        <>
          {/* Summary stats */}
          <div className="mb-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Open Positions</p>
              <p className="text-2xl font-semibold text-white">{positions.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Total Unrealized PnL</p>
              <p className={`text-2xl font-semibold ${
                totalUnrealizedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}>
                {formatCurrency(totalUnrealizedPnl)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Total Margin</p>
              <p className="text-2xl font-semibold text-sky-300">{formatCurrency(totalMargin)}</p>
            </div>
          </div>

          {/* Position cards grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {positions.map((position) => (
              <PositionCard key={`${position.symbol}-${position.side}`} position={position} profitTarget={target} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
