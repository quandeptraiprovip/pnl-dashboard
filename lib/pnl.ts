export type PnLEntry = {
  id: string;
  date: string;
  pnl: number;
  balance: number;
};

export type PnLInput = {
  id: string;
  date: string;
  pnl: number;
};

export type DashboardMetrics = {
  currentBalance: number;
  totalPnL: number;
  maxDrawdown: number;
  winDays: number;
  lossDays: number;
};

export type LedgerState = {
  initialBalance: number | null;
  entries: PnLEntry[];
};

export const STORAGE_KEY = 'pnl-dashboard-state-v1';

export function sortEntries(entries: PnLInput[]): PnLInput[] {
  return [...entries].sort((left, right) => {
    const dateDiff = left.date.localeCompare(right.date);
    if (dateDiff !== 0) {
      return dateDiff;
    }
    return left.id.localeCompare(right.id);
  });
}

export function rebuildLedger(initialBalance: number, entries: PnLInput[]): PnLEntry[] {
  let runningBalance = initialBalance;

  return sortEntries(entries).map((entry) => {
    runningBalance += entry.pnl;

    return {
      id: entry.id,
      date: entry.date,
      pnl: entry.pnl,
      balance: runningBalance,
    } satisfies PnLEntry;
  });
}

export function calculateMetrics(initialBalance: number, entries: PnLEntry[]): DashboardMetrics {
  const currentBalance = entries.at(-1)?.balance ?? initialBalance;
  const totalPnL = currentBalance - initialBalance;

  let peakBalance = initialBalance;
  let maxDrawdown = 0;
  let winDays = 0;
  let lossDays = 0;

  for (const entry of entries) {
    if (entry.pnl > 0) {
      winDays += 1;
    } else if (entry.pnl < 0) {
      lossDays += 1;
    }

    if (entry.balance > peakBalance) {
      peakBalance = entry.balance;
    }

    if (peakBalance > 0) {
      const drawdown = (peakBalance - entry.balance) / peakBalance;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    }
  }

  return {
    currentBalance,
    totalPnL,
    maxDrawdown,
    winDays,
    lossDays,
  };
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

export function createCsv(entries: PnLEntry[]) {
  const rows = ['Date,PnL,Balance after trade'];
  for (const entry of entries) {
    rows.push(`${entry.date},${entry.pnl},${entry.balance}`);
  }
  return rows.join('\n');
}
