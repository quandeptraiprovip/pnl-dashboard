import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction, PnLSummary } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const userId = searchParams.get('userId') || 'default-user';
  const symbol = searchParams.get('symbol') || 'BTC_USDT';
  const mode = searchParams.get('mode') || 'futures';
  return rebuild(userId, symbol, mode);
}

export async function POST(request: NextRequest) {
  const { userId = 'default-user', symbol = 'BTC_USDT', mode = 'futures' } = await request.json();
  return rebuild(userId, symbol, mode);
}

async function rebuild(userId: string, symbol: string, mode: string) {
  try {
    await dbConnect();

    console.log(`🔧 Rebuilding PnLSummary for ${userId}/${symbol}/${mode}`);

    // Fetch all transactions
    const allTransactions = await Transaction.find({ userId, symbol });
    console.log(`📊 Found ${allTransactions.length} transactions`);

    if (allTransactions.length === 0) {
      return NextResponse.json({
        status: 'ERROR',
        message: 'No transactions found for this user/symbol',
      });
    }

    // Calculate stats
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

    console.log('📈 Calculated stats:', {
      totalTransactions: allTransactions.length,
      totalProfit,
      totalCommission,
      netProfit: totalProfit - totalCommission,
      closeShort: closeShortCount,
      closeLong: closeLongCount,
      winRate: winRate.toFixed(2) + '%',
    });

    // Update PnLSummary
    console.log('💾 Updating PnLSummary...');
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

    console.log('✅ PnLSummary updated successfully');

    return NextResponse.json({
      status: 'SUCCESS',
      message: 'PnLSummary rebuilt from existing transactions',
      summary: {
        totalTransactions: allTransactions.length,
        totalProfit: Number(totalProfit.toFixed(6)),
        totalCommission: Number(totalCommission.toFixed(6)),
        netProfit: Number((totalProfit - totalCommission).toFixed(6)),
        closeShort: closeShortCount,
        closeLong: closeLongCount,
        winRate: Number(winRate.toFixed(2)),
        profitableCount,
        losingCount,
        avgProfit: Number(avgProfit.toFixed(6)),
        maxProfit: Number(maxProfit.toFixed(6)),
        maxLoss: Number(maxLoss.toFixed(6)),
      },
    });
  } catch (error) {
    console.error('❌ Rebuild error:', error);
    return NextResponse.json(
      {
        status: 'ERROR',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
