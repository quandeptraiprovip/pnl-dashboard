import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, SyncMetadata, PnLSummary } from '@/lib/db/schemas';
import { MexcTrade } from '@/lib/mexc';

export async function POST(request: NextRequest) {
  try {
    await dbConnect();

    const { trades, symbol, mode, userId } = await request.json();

    if (!trades || !symbol || !mode || !userId) {
      return NextResponse.json(
        { error: 'Missing required fields: trades, symbol, mode, userId' },
        { status: 400 },
      );
    }

    // Filter: Only close taker orders (side 2 or 4, isMaker = false)
    console.log('Total trades received:', trades.length);
    console.log('Sample trade:', JSON.stringify(trades[0], null, 2));

    const closeOrders = trades.filter(
      (t: MexcTrade) => !t.isMaker && (t.side === 2 || t.side === 4),
    );

    console.log('Close taker orders filtered:', closeOrders.length);
    console.log('Close orders sample:', closeOrders.length > 0 ? JSON.stringify(closeOrders[0], null, 2) : 'none');

    if (closeOrders.length === 0) {
      console.log('⚠️ NO CLOSE TAKER ORDERS FOUND - Returning early');
      console.log('All trades received. Filtering for close taker orders (side 2 or 4, isMaker=false)');
      console.log('Sample trades:', trades.slice(0, 3).map(t => ({ id: t.id, side: t.side, isMaker: t.isMaker })));
      return NextResponse.json({
        message: 'No close taker orders to save',
        saved: 0,
        duplicates: 0,
      });
    }

    // Check for existing transactions
    const existingIds = await Transaction.find(
      { mexcTradeId: { $in: closeOrders.map((t: MexcTrade) => t.id) }, userId },
      { mexcTradeId: 1 },
    );
    const existingIdSet = new Set(existingIds.map((doc) => doc.mexcTradeId));

    // Filter out duplicates
    const newTransactions = closeOrders.filter((t: MexcTrade) => !existingIdSet.has(t.id));

    let result: any = [];

    if (newTransactions.length === 0) {
      console.log('⚠️ No new transactions to save. Checking if PnLSummary exists...');

      const existingSummary = await PnLSummary.findOne({ userId, symbol, mode });
      if (existingSummary) {
        console.log('✅ PnLSummary already exists, no update needed');
        return NextResponse.json({
          message: 'All transactions already exist',
          saved: 0,
          duplicates: closeOrders.length,
        });
      }

      console.log('⚠️ PnLSummary does not exist, will create from existing transactions');
    } else {
      console.log('Inserting', newTransactions.length, 'new transactions...');
      result = await Transaction.insertMany(
        newTransactions.map((t: MexcTrade) => ({
          userId,
          mexcTradeId: t.id,
          symbol: t.symbol,
          side: t.side || 0,
          qty: Number(t.qty),
          price: Number(t.price),
          commission: Number(t.commission),
          profit: t.profit || 0,
          timestamp: t.time,
        })),
        { ordered: false },
      );
      console.log('✅ Transactions inserted successfully:', result.length, 'records');
    }


    // Update sync metadata (only if there are new transactions)
    if (newTransactions.length > 0) {
      const latestTransaction = newTransactions[newTransactions.length - 1];
      await SyncMetadata.findOneAndUpdate(
        { userId, symbol, mode },
        {
          userId,
          symbol,
          mode,
          lastSyncTime: Date.now(),
          lastFetchedTradeId: latestTransaction.id,
          $inc: { totalTransactionsSynced: newTransactions.length },
        },
        { upsert: true, new: true },
      );
    }

    // Update PnL Summary (cached stats)
    console.log('Fetching all transactions for PnL summary...');
    const allTransactions = await Transaction.find({ userId, symbol });
    console.log('All transactions count:', allTransactions.length);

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

    console.log('PnL Summary stats calculated:', {
      totalTransactions: allTransactions.length,
      totalProfit,
      totalCommission,
      closeShort: closeShortCount,
      closeLong: closeLongCount,
    });

    try {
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

      console.log('PnL Summary saved:', pnlSummaryResult ? 'SUCCESS' : 'FAILED');
      console.log('PnL Summary document:', pnlSummaryResult);
    } catch (pnlError) {
      console.error('Error saving PnL Summary:', pnlError);
      throw pnlError;
    }

    const finalResponse = {
      message: `Successfully saved ${result.length} transactions`,
      saved: result.length,
      duplicates: closeOrders.length - newTransactions.length,
      total: closeOrders.length,
    };

    console.log('✅ FINAL RESPONSE:', JSON.stringify(finalResponse, null, 2));

    return NextResponse.json(finalResponse);
  } catch (error) {
    console.error('Save transactions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to save transactions' },
      { status: 500 },
    );
  }
}
