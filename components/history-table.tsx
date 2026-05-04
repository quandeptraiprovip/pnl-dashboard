import { formatCurrency, PnLEntry } from '@/lib/pnl';

type HistoryTableProps = {
  entries: PnLEntry[];
};

export function HistoryTable({ entries }: HistoryTableProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Ledger</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">History</h2>
        </div>
        <p className="text-sm text-slate-500">{entries.length} entries</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-y-2 text-left text-sm" role="table" aria-label="Trading history">
          <thead>
            <tr className="text-slate-400">
              <th scope="col" className="px-4 py-2 font-medium">Date</th>
              <th scope="col" className="px-4 py-2 font-medium">PnL</th>
              <th scope="col" className="px-4 py-2 font-medium">Balance after trade</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td className="rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-4 text-slate-400" colSpan={3}>
                  No entries yet. Add the first trading day above.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className="text-slate-200">
                  <td className="rounded-l-2xl border border-white/10 bg-slate-950/40 px-4 py-4">{entry.date}</td>
                  <td className={`border-y border-white/10 bg-slate-950/40 px-4 py-4 font-medium ${entry.pnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {formatCurrency(entry.pnl)}
                  </td>
                  <td className="rounded-r-2xl border border-white/10 bg-slate-950/40 px-4 py-4">{formatCurrency(entry.balance)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
