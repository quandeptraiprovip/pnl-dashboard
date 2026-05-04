import mongoose, { Schema, Document } from 'mongoose';

// Transaction (Close Taker Orders)
export interface ITransaction extends Document {
  userId: string;
  mexcTradeId: string; // MEXC API trade ID (unique)
  symbol: string;
  side: number; // 2 = Close Short, 4 = Close Long
  qty: number;
  price: number;
  commission: number;
  profit: number;
  timestamp: number; // MEXC timestamp (milliseconds)
  createdAt: Date;
  updatedAt: Date;
}

export const TransactionSchema = new Schema<ITransaction>(
  {
    userId: { type: String, required: true, index: true },
    mexcTradeId: {
      type: String,
      required: true,
      unique: true,
      sparse: true,
      index: true,
    },
    symbol: { type: String, required: true, index: true },
    side: { type: Number, required: true }, // 2 or 4
    qty: { type: Number, required: true },
    price: { type: Number, required: true },
    commission: { type: Number, required: true },
    profit: { type: Number, required: true },
    timestamp: { type: Number, required: true, index: true },
  },
  { timestamps: true }
);

// Create compound indexes
TransactionSchema.index({ userId: 1, symbol: 1, timestamp: 1 });
TransactionSchema.index({ userId: 1, createdAt: 1 });

// Sync Metadata
export interface ISyncMetadata extends Document {
  userId: string;
  symbol: string;
  mode: 'spot' | 'futures';
  lastSyncTime: number; // Last sync timestamp
  lastFetchedTradeId: string; // Last trade ID fetched (to avoid duplicates)
  totalTransactionsSynced: number;
  createdAt: Date;
  updatedAt: Date;
}

export const SyncMetadataSchema = new Schema<ISyncMetadata>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true },
    mode: { type: String, enum: ['spot', 'futures'], required: true },
    lastSyncTime: { type: Number, default: 0 },
    lastFetchedTradeId: { type: String, default: '' },
    totalTransactionsSynced: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Create unique compound index for user + symbol + mode
SyncMetadataSchema.index({ userId: 1, symbol: 1, mode: 1 }, { unique: true });

// PnL Summary (cached aggregated stats)
export interface IPnLSummary extends Document {
  userId: string;
  symbol: string;
  mode: 'spot' | 'futures';
  totalTransactions: number;
  totalProfit: number;
  totalCommission: number;
  netProfit: number;
  closeShort: number;
  closeLong: number;
  profitableCount: number;
  losingCount: number;
  winRate: number;
  avgProfit: number;
  maxProfit: number;
  maxLoss: number;
  lastUpdated: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const PnLSummarySchema = new Schema<IPnLSummary>(
  {
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true },
    mode: { type: String, enum: ['spot', 'futures'], required: true },
    totalTransactions: { type: Number, default: 0 },
    totalProfit: { type: Number, default: 0 },
    totalCommission: { type: Number, default: 0 },
    netProfit: { type: Number, default: 0 },
    closeShort: { type: Number, default: 0 },
    closeLong: { type: Number, default: 0 },
    profitableCount: { type: Number, default: 0 },
    losingCount: { type: Number, default: 0 },
    winRate: { type: Number, default: 0 },
    avgProfit: { type: Number, default: 0 },
    maxProfit: { type: Number, default: 0 },
    maxLoss: { type: Number, default: 0 },
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Create unique compound index
PnLSummarySchema.index({ userId: 1, symbol: 1, mode: 1 }, { unique: true });

// Models
export const Transaction =
  mongoose.models.Transaction || mongoose.model<ITransaction>('Transaction', TransactionSchema);

export const SyncMetadata =
  mongoose.models.SyncMetadata || mongoose.model<ISyncMetadata>('SyncMetadata', SyncMetadataSchema);

export const PnLSummary =
  mongoose.models.PnLSummary || mongoose.model<IPnLSummary>('PnLSummary', PnLSummarySchema);

// Monthly Target
export interface IMonthlyTarget extends Document {
  userId: string;
  yearMonth: string; // "YYYY-MM"
  targetAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const MonthlyTargetSchema = new Schema<IMonthlyTarget>(
  {
    userId: { type: String, required: true, index: true },
    yearMonth: { type: String, required: true },
    targetAmount: { type: Number, required: true },
  },
  { timestamps: true }
);

MonthlyTargetSchema.index({ userId: 1, yearMonth: 1 }, { unique: true });

export const MonthlyTarget =
  mongoose.models.MonthlyTarget || mongoose.model<IMonthlyTarget>('MonthlyTarget', MonthlyTargetSchema);
