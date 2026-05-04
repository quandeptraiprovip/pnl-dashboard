import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  try {
    const symbol = request.nextUrl.searchParams.get('symbol');
    const userId = request.nextUrl.searchParams.get('userId');

    if (!symbol || !userId) {
      return NextResponse.json(
        { error: 'Missing symbol or userId' },
        { status: 400 },
      );
    }

    await dbConnect();

    const transactions = await Transaction.find({
      userId,
      symbol,
      side: { $in: [2, 4] },
    })
      .sort({ timestamp: 1 })
      .lean();

    const dailyMap = new Map<
      string,
      { pnl: number; tradeCount: number; profitableCount: number }
    >();

    for (const tx of transactions) {
      const date = new Date(tx.timestamp).toLocaleDateString('en-CA');
      const day = dailyMap.get(date) ?? {
        pnl: 0,
        tradeCount: 0,
        profitableCount: 0,
      };

      const tradePnl = (tx.profit || 0) - (tx.commission || 0);
      day.pnl += tradePnl;
      day.tradeCount += 1;
      if (tradePnl > 0) {
        day.profitableCount += 1;
      }

      dailyMap.set(date, day);
    }

    const data = Array.from(dailyMap.entries())
      .map(([date, day]) => ({
        date,
        pnl: Number(day.pnl.toFixed(2)),
        tradeCount: day.tradeCount,
        winRate: day.tradeCount > 0 ? day.profitableCount / day.tradeCount : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Error fetching daily PnL:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
