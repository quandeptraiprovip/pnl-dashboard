import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, PnLSummary } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const searchParams = request.nextUrl.searchParams;
    const symbol = searchParams.get('symbol');
    const userId = searchParams.get('userId');

    if (!symbol || !userId) {
      return NextResponse.json(
        { error: 'Missing required parameters: symbol, userId' },
        { status: 400 },
      );
    }

    // Get summary from cache first
    const summary = await PnLSummary.findOne({ userId, symbol });

    if (!summary || summary.totalTransactions === 0) {
      return NextResponse.json({
        symbol,
        totalTransactions: 0,
        totalProfit: 0,
        totalCommission: 0,
        netProfit: 0,
        closeShort: 0,
        closeLong: 0,
        winRate: 0,
        avgProfit: 0,
        profitableCount: 0,
        losingCount: 0,
        maxProfit: 0,
        maxLoss: 0,
        dailyBreakdown: [],
        lastUpdate: new Date().toISOString(),
      });
    }

    // Use cached summary stats
    const totalProfit = summary.totalProfit;
    const totalCommission = summary.totalCommission;
    const closeShortCount = summary.closeShort;
    const closeLongCount = summary.closeLong;
    const profitableCount = summary.profitableCount;
    const winRate = summary.winRate;
    const avgProfit = summary.avgProfit;

    // Fetch transactions for daily breakdown
    const transactions = await Transaction.find({ userId, symbol }).sort({ timestamp: 1 });

    // Group by date for daily breakdown
    const dailyStats = new Map<string, any>();
    transactions.forEach((t) => {
      const date = new Date(t.timestamp).toLocaleDateString('en-CA');
      if (!dailyStats.has(date)) {
        dailyStats.set(date, {
          date,
          count: 0,
          profit: 0,
          commission: 0,
          trades: [],
        });
      }
      const day = dailyStats.get(date);
      day.count += 1;
      day.profit += t.profit;
      day.commission += t.commission;
      day.trades.push(t);
    });

    const dailyBreakdown = Array.from(dailyStats.values()).map((day) => ({
      date: day.date,
      transactionCount: day.count,
      dailyProfit: Number(day.profit.toFixed(6)),
      dailyCommission: Number(day.commission.toFixed(6)),
    }));

    return NextResponse.json({
      symbol,
      totalTransactions: summary.totalTransactions,
      totalProfit: Number(totalProfit.toFixed(6)),
      totalCommission: Number(totalCommission.toFixed(6)),
      netProfit: Number(summary.netProfit.toFixed(6)),
      closeShort: closeShortCount,
      closeLong: closeLongCount,
      winRate: Number(winRate.toFixed(2)),
      profitableCount,
      losingCount: summary.losingCount,
      avgProfit: Number(avgProfit.toFixed(6)),
      maxProfit: Number(summary.maxProfit.toFixed(6)),
      maxLoss: Number(summary.maxLoss.toFixed(6)),
      dailyBreakdown,
      lastUpdate: summary.lastUpdated || new Date().toISOString(),
    });
  } catch (error) {
    console.error('Get transactions stats error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to get stats' },
      { status: 500 },
    );
  }
}
