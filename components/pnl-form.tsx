'use client';

import { useState } from 'react';

import { formatCurrency } from '@/lib/pnl';

type PnlFormProps = {
  onSubmitEntry: (entry: { date: string; pnl: number }) => void;
  onSetInitialBalance: (balance: number) => void;
  hasInitialBalance: boolean;
};

const today = new Date().toISOString().slice(0, 10);

export function PnlForm({ onSubmitEntry, onSetInitialBalance, hasInitialBalance }: PnlFormProps) {
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [isFetchingBalance, setIsFetchingBalance] = useState(false);
  const [fetchMessage, setFetchMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  function handleInitialBalanceSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(initialBalance);

    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }

    onSetInitialBalance(parsed);
    setDate(today);
    setAmount('');
  }

  async function handleFetchFromMexc() {
    setIsFetchingBalance(true);
    setFetchMessage(null);

    try {
      // Step 1: Get credentials from localStorage
      const credentialsStr = localStorage.getItem('mexc-credentials-v1');
      if (!credentialsStr) {
        throw new Error('MEXC credentials not found. Please set them up first.');
      }

      let credentials;
      try {
        credentials = JSON.parse(credentialsStr);
      } catch {
        throw new Error('Invalid MEXC credentials format');
      }

      if (!credentials.apiKey || !credentials.apiSecret) {
        throw new Error('MEXC API key or secret is missing');
      }

      // Step 2: Store credentials securely in httpOnly cookies
      console.log('📝 Storing credentials securely...');
      const storeResponse = await fetch('/api/mexc/store-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: credentials.apiKey,
          apiSecret: credentials.apiSecret,
        }),
      });

      if (!storeResponse.ok) {
        throw new Error('Failed to store credentials securely');
      }

      // Step 3: Fetch balance (credentials read from secure httpOnly cookie)
      console.log('📊 Fetching balance from MEXC...');
      const balanceResponse = await fetch('/api/mexc/account-balance?mode=futures');

      if (!balanceResponse.ok) {
        const errorData = await balanceResponse.json();
        throw new Error(errorData.error || 'Failed to fetch balance');
      }

      const data = await balanceResponse.json();

      if (typeof data.balance !== 'number' || data.balance < 0) {
        throw new Error('Invalid balance data received from MEXC');
      }

      setInitialBalance(data.balance.toFixed(2));
      setFetchMessage({
        type: 'success',
        text: `✅ Balance: ${formatCurrency(data.balance)}`,
      });
      console.log('✅ Balance fetched successfully:', data.balance);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Error fetching balance:', errorMsg);
      setFetchMessage({
        type: 'error',
        text: errorMsg,
      });
    } finally {
      setIsFetchingBalance(false);
    }
  }

  function handleEntrySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(amount);

    if (!date || !Number.isFinite(parsed) || parsed === 0) {
      return;
    }

    onSubmitEntry({
      date,
      pnl: parsed,
    });

    setAmount('');
  }

  if (!hasInitialBalance) {
    return (
      <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
        <div className="mb-4">
          <p className="text-xs uppercase tracking-[0.24em] text-emerald-300/80">Setup</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">Set starting capital</h2>
          <p className="mt-2 text-sm text-slate-400">Enter the account balance you want the ledger to start from.</p>
        </div>

        {fetchMessage && (
          <div
            className={`mb-4 rounded-2xl border p-4 flex items-start justify-between ${
              fetchMessage.type === 'success'
                ? 'border-emerald-400/20 bg-emerald-500/10'
                : 'border-rose-400/20 bg-rose-500/10'
            }`}
          >
            <p className={`text-xs ${fetchMessage.type === 'success' ? 'text-emerald-200' : 'text-rose-200'}`}>
              {fetchMessage.text}
            </p>
            <button
              onClick={() => setFetchMessage(null)}
              aria-label="Dismiss message"
              className={`text-xs focus-visible:ring-2 focus-visible:ring-offset-2 rounded ${fetchMessage.type === 'success' ? 'text-emerald-300 hover:text-emerald-200 focus-visible:ring-emerald-300' : 'text-rose-300 hover:text-rose-200 focus-visible:ring-rose-300'}`}
            >
              ×
            </button>
          </div>
        )}

        <form className="grid gap-4 sm:grid-cols-[1fr_auto_auto]" onSubmit={handleInitialBalanceSubmit}>
          <label className="grid gap-2">
            <span className="text-sm text-slate-300">Initial balance</span>
            <input
              type="number"
              name="initialBalance"
              inputMode="decimal"
              step="0.01"
              min="0"
              autocomplete="off"
              value={initialBalance}
              onChange={(event) => setInitialBalance(event.target.value)}
              className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/60 focus-visible:ring-2 focus-visible:ring-emerald-300"
              placeholder="10000"
            />
          </label>
          <button
            type="button"
            onClick={handleFetchFromMexc}
            disabled={isFetchingBalance}
            className="self-end rounded-2xl border border-blue-400/20 bg-blue-500/10 px-4 py-3 text-sm font-medium text-blue-200 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isFetchingBalance ? 'Fetching...' : 'Get from MEXC'}
          </button>
          <button
            type="submit"
            className="self-end rounded-2xl bg-emerald-400 px-5 py-3 font-medium text-slate-950 transition hover:bg-emerald-300"
          >
            Start ledger
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.24em] text-emerald-300/80">Entry</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Add daily PnL</h2>
        <p className="mt-2 text-sm text-slate-400">Record one entry per day. Positive values increase equity, negative values reduce it.</p>
      </div>
      <form className="grid gap-4 md:grid-cols-[1fr_1fr_auto]" onSubmit={handleEntrySubmit}>
        <label className="grid gap-2">
          <span className="text-sm text-slate-300">Date</span>
          <input
            type="date"
            name="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-white outline-none transition focus:border-emerald-400/60 focus-visible:ring-2 focus-visible:ring-emerald-300"
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm text-slate-300">PnL amount</span>
          <input
            type="number"
            name="pnlAmount"
            inputMode="decimal"
            step="0.01"
            autocomplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/60 focus-visible:ring-2 focus-visible:ring-emerald-300"
            placeholder="-120.50"
          />
        </label>
        <button
          type="submit"
          className="self-end rounded-2xl bg-emerald-400 px-5 py-3 font-medium text-slate-950 transition hover:bg-emerald-300"
        >
          Save entry
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-500">Example: a +$250 day or a -$180 day.</p>
    </section>
  );
}
