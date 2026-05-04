import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, PnLSummary } from '@/lib/db/schemas';

export async function POST(request: NextRequest) {
  try {
    console.log('🧪 TEST: Starting test save with sample data');
    await dbConnect();
    console.log('🧪 TEST: Database connected');

    const userId = 'test-user-' + Date.now();
    const symbol = 'BTC_USDT';
    const mode = 'futures';

    // Sample test trades that are close taker orders
    const sampleTrades = [
      {
        id: 'test-trade-' + Date.now() + '-1',
        symbol: 'BTC_USDT',
        side: 2, // Close Short
        isMaker: false,
        qty: 1,
        price: 65000,
        commission: 10,
        profit: 100,
        time: Date.now(),
      },
      {
        id: 'test-trade-' + Date.now() + '-2',
        symbol: 'BTC_USDT',
        side: 4, // Close Long
        isMaker: false,
        qty: 1,
        price: 65100,
        commission: 10,
        profit: -50,
        time: Date.now(),
      },
    ];

    console.log('🧪 TEST: Sample trades prepared:', sampleTrades);

    // Filter close orders
    const closeOrders = sampleTrades.filter(
      (t: any) => !t.isMaker && (t.side === 2 || t.side === 4),
    );

    console.log('🧪 TEST: Close orders filtered:', closeOrders.length);

    if (closeOrders.length === 0) {
      return NextResponse.json({
        status: 'FAILED',
        reason: 'No close orders filtered',
        trades: sampleTrades,
      });
    }

    // Check existing
    const existingIds = await Transaction.find(
      { mexcTradeId: { $in: closeOrders.map((t: any) => t.id) }, userId },
      { mexcTradeId: 1 },
    );

    console.log('🧪 TEST: Existing transactions found:', existingIds.length);

    const existingIdSet = new Set(existingIds.map((doc) => doc.mexcTradeId));
    const newTransactions = closeOrders.filter((t: any) => !existingIdSet.has(t.id));

    console.log('🧪 TEST: New transactions to save:', newTransactions.length);

    if (newTransactions.length === 0) {
      return NextResponse.json({
        status: 'SKIPPED',
        reason: 'All transactions already exist',
      });
    }

    // Prepare documents
    const docs = newTransactions.map((t: any) => ({
      userId,
      mexcTradeId: t.id,
      symbol: t.symbol,
      side: t.side || 0,
      qty: Number(t.qty),
      price: Number(t.price),
      commission: Number(t.commission),
      profit: t.profit || 0,
      timestamp: t.time,
    }));

    console.log('🧪 TEST: Documents prepared for insertion:', docs);

    // Insert
    const result = await Transaction.insertMany(docs, { ordered: false });
    console.log('🧪 TEST: Transactions inserted:', result.length);

    // Fetch all and update summary
    console.log('🧪 TEST: Fetching all transactions for user:', userId);
    const allTransactions = await Transaction.find({ userId, symbol });
    console.log('🧪 TEST: Total transactions found:', allTransactions.length);

    if (allTransactions.length === 0) {
      return NextResponse.json({
        status: 'PARTIAL',
        reason: 'Transactions inserted but none found on query',
        inserted: result.length,
      });
    }

    const closeShortCount = allTransactions.filter((t) => t.side === 2).length;
    const closeLongCount = allTransactions.filter((t) => t.side === 4).length;
    const totalProfit = allTransactions.reduce((sum, t) => sum + t.profit, 0);
    const totalCommission = allTransactions.reduce((sum, t) => sum + t.commission, 0);
    const profitableCount = allTransactions.filter((t) => t.profit > 0).length;
    const losingCount = allTransactions.length - profitableCount;
    const winRate = allTransactions.length > 0 ? (profitableCount / allTransactions.length) * 100 : 0;
    const avgProfit = allTransactions.length > 0 ? totalProfit / allTransactions.length : 0;
    const maxProfit = Math.max(...allTransactions.map((t) => t.profit), 0);
    const maxLoss = Math.min(...allTransactions.map((t) => t.profit), 0);

    console.log('🧪 TEST: Stats calculated:', {
      totalProfit,
      totalCommission,
      closeShort: closeShortCount,
      closeLong: closeLongCount,
      profitableCount,
    });

    // Update PnL Summary
    console.log('🧪 TEST: Updating PnLSummary...');
    const pnlSummaryResult = await PnLSummary.findOneAndUpdate(
      { userId, symbol, mode },
      {
        userId,
        symbol,
        mode,
        totalTransactions: allTransactions.length,
        totalProfit,
        totalCommission,
        netProfit: totalProfit - totalCommission,
        closeShort: closeShortCount,
        closeLong: closeLongCount,
        profitableCount,
        losingCount,
        winRate,
        avgProfit,
        maxProfit,
        maxLoss,
        lastUpdated: new Date(),
      },
      { upsert: true, new: true },
    );

    console.log('🧪 TEST: PnLSummary result:', pnlSummaryResult ? 'SUCCESS' : 'FAILED');
    console.log('🧪 TEST: PnLSummary document:', pnlSummaryResult);

    return NextResponse.json({
      status: 'SUCCESS',
      inserted: result.length,
      transactionsTotal: allTransactions.length,
      pnlSummary: pnlSummaryResult,
    });
  } catch (error) {
    console.error('🧪 TEST ERROR:', error);
    return NextResponse.json(
      {
        status: 'ERROR',
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 },
    );
  }
}
