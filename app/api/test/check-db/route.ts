import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, PnLSummary } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const userId = 'default-user';
    const symbol = 'BTC_USDT';

    console.log('🔍 Checking database...');

    // Check transactions
    const transactionsCount = await Transaction.countDocuments({ userId, symbol });
    const sampleTransaction = await Transaction.findOne({ userId, symbol });

    console.log('📊 Transactions:', {
      count: transactionsCount,
      sample: sampleTransaction ? {
        id: sampleTransaction.mexcTradeId,
        symbol: sampleTransaction.symbol,
        side: sampleTransaction.side,
        profit: sampleTransaction.profit,
      } : null,
    });

    // Check PnLSummary
    const pnlSummary = await PnLSummary.findOne({ userId, symbol });

    console.log('📈 PnLSummary:', pnlSummary ? {
      found: true,
      totalTransactions: pnlSummary.totalTransactions,
      totalProfit: pnlSummary.totalProfit,
      totalCommission: pnlSummary.totalCommission,
      netProfit: pnlSummary.netProfit,
      lastUpdated: pnlSummary.lastUpdated,
    } : { found: false });

    // Check all collections
    const db = (await dbConnect()).connection.db;
    const collections = await db.listCollections().toArray();
    const collectionNames = collections.map(c => c.name);

    console.log('📦 Collections in database:', collectionNames);

    return NextResponse.json({
      transactions: {
        count: transactionsCount,
        sample: sampleTransaction,
      },
      pnlSummary: pnlSummary ? {
        exists: true,
        data: pnlSummary.toObject(),
      } : { exists: false },
      collections: collectionNames,
    });
  } catch (error) {
    console.error('❌ Database check error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
