import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, MonthlyTarget } from '@/lib/db/schemas';

function getStatus(projectedPnl: number, targetAmount: number, actualPnl: number): string {
  if (actualPnl >= targetAmount) return 'achieved';
  if (projectedPnl >= targetAmount) return 'on_track';
  if (projectedPnl >= targetAmount * 0.8) return 'slightly_behind';
  if (projectedPnl >= targetAmount * 0.5) return 'at_risk';
  return 'off_track';
}

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    await dbConnect();

    const now = new Date();
    const yearMonth = now.toLocaleDateString('en-CA').slice(0, 7); // "2026-04"
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysPassed = now.getDate();
    const daysLeft = daysInMonth - daysPassed;

    // Fetch target for current month
    const target = await MonthlyTarget.findOne({ userId, yearMonth }).lean();

    if (!target) {
      return NextResponse.json({
        yearMonth,
        targetAmount: null,
        actualPnl: 0,
        progress: 0,
        daysPassed,
        daysInMonth,
        daysLeft,
        currentDailyAvg: 0,
        dailyPaceNeeded: 0,
        projectedPnl: 0,
        status: 'no_target',
        bestDay: null,
        worstDay: null,
        history: [],
      });
    }

    // Fetch transactions for current month
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const txs = await Transaction.find({
      userId,
      side: { $in: [2, 4] },
      timestamp: { $gte: startOfMonth },
    }).lean();

    // Group by day
    const dailyMap = new Map<string, { pnl: number; tradeCount: number }>();
    let actualPnl = 0;

    txs.forEach((tx) => {
      const dayStr = new Date(tx.timestamp).toLocaleDateString('en-CA');
      const txPnl = (tx.profit || 0) - (tx.commission || 0);
      actualPnl += txPnl;

      const day = dailyMap.get(dayStr) ?? { pnl: 0, tradeCount: 0 };
      day.pnl += txPnl;
      day.tradeCount += 1;
      dailyMap.set(dayStr, day);
    });

    // Calculate metrics
    const progress = target.targetAmount > 0 ? (actualPnl / target.targetAmount) * 100 : 0;
    const currentDailyAvg = daysPassed > 0 ? actualPnl / daysPassed : 0;
    const projectedPnl = actualPnl + currentDailyAvg * daysLeft;
    const dailyPaceNeeded = daysLeft > 0 ? (target.targetAmount - actualPnl) / daysLeft : 0;

    // Find best and worst day
    let bestDay = null;
    let worstDay = null;

    for (const [date, data] of dailyMap.entries()) {
      if (!bestDay || data.pnl > bestDay.pnl) {
        bestDay = { date, pnl: data.pnl };
      }
      if (!worstDay || data.pnl < worstDay.pnl) {
        worstDay = { date, pnl: data.pnl };
      }
    }

    const status = getStatus(projectedPnl, target.targetAmount, actualPnl);

    // Build history by calculating actual PnL for each past month
    const allTargets = await MonthlyTarget.find({ userId }).sort({ yearMonth: -1 }).lean();
    const history = [];

    for (const t of allTargets) {
      if (t.yearMonth === yearMonth) continue; // Skip current month

      const [year, month] = t.yearMonth.split('-').map(Number);
      const startOfPastMonth = new Date(year, month - 1, 1).getTime();
      const endOfPastMonth = new Date(year, month, 0, 23, 59, 59, 999).getTime();

      const pastTxs = await Transaction.find({
        userId,
        side: { $in: [2, 4] },
        timestamp: { $gte: startOfPastMonth, $lte: endOfPastMonth },
      }).lean();

      const actualPastPnl = pastTxs.reduce((sum, tx) => sum + ((tx.profit || 0) - (tx.commission || 0)), 0);
      const difference = actualPastPnl - t.targetAmount;
      const percentDiff = t.targetAmount > 0 ? (difference / t.targetAmount) * 100 : 0;

      history.push({
        yearMonth: t.yearMonth,
        targetAmount: t.targetAmount,
        actualPnl: actualPastPnl,
        difference,
        percentDiff,
        achieved: actualPastPnl >= t.targetAmount,
      });
    }

    return NextResponse.json({
      yearMonth,
      targetAmount: target.targetAmount,
      actualPnl: Number(actualPnl.toFixed(2)),
      progress: Number(progress.toFixed(1)),
      daysPassed,
      daysInMonth,
      daysLeft,
      currentDailyAvg: Number(currentDailyAvg.toFixed(2)),
      dailyPaceNeeded: Number(dailyPaceNeeded.toFixed(2)),
      projectedPnl: Number(projectedPnl.toFixed(2)),
      status,
      bestDay,
      worstDay,
      history,
    });
  } catch (error) {
    console.error('Error calculating monthly progress:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
