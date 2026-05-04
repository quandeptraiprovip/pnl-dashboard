import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { Transaction } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  try {
    console.log('🔄 Balance Curve API called');

    await dbConnect();
    console.log('✅ DB connected');

    const symbol = request.nextUrl.searchParams.get('symbol');
    const userId = request.nextUrl.searchParams.get('userId');
    const initialBalance = request.nextUrl.searchParams.get('initialBalance');
    const startDate = request.nextUrl.searchParams.get('startDate');
    const endDate = request.nextUrl.searchParams.get('endDate');

    console.log('📥 Params:', { symbol, userId, initialBalance, startDate, endDate });

    if (!symbol || !userId) {
      return NextResponse.json(
        { error: 'Missing symbol or userId' },
        { status: 400 },
      );
    }

    const currentBalance = initialBalance ? Number(initialBalance) : 0;
    console.log('💰 Current Balance:', currentBalance);

    // Fetch ALL transactions (without date filter) to calculate cumulative balances
    console.log('📊 Fetching transactions...');
    const allTransactions = await Transaction.find({ userId, symbol, side: { $in: [2, 4] } })
      .sort({ timestamp: 1 })
      .lean();

    console.log('✅ Found transactions:', allTransactions.length);

    if (allTransactions.length === 0) {
      console.log('⚠️ No transactions found');
      return NextResponse.json({
        data: [],
        message: 'No transactions found',
        initialBalance: currentBalance,
        periodStartBalance: currentBalance,
        finalBalance: currentBalance,
      });
    }

    // Calculate TRUE initial balance by working backwards from current balance
    console.log('🧮 Calculating TRUE initial balance...');
    let totalPnL = 0;
    allTransactions.forEach((tx) => {
      const profit = Number(tx.profit) || 0;
      const fee = Number(tx.commission) || 0;
      totalPnL += profit - fee;
    });
    const trueInitialBalance = currentBalance - totalPnL;
    console.log('✅ Total P&L:', totalPnL, '| TRUE Initial:', trueInitialBalance);

    console.log('🔍 Initial Balance Calculation:');
    console.log('Current Balance (from MEXC):', currentBalance);
    console.log('Total P&L from all trades:', totalPnL);
    console.log('TRUE Initial Balance:', trueInitialBalance);

    // Calculate cumulative balance for ALL transactions
    const cumulativeBalances = new Map<number, number>(); // timestamp -> cumulative balance
    let cumulativeBalance = trueInitialBalance;

    allTransactions.forEach((tx) => {
      const profit = tx.profit || 0;
      const fee = tx.commission || 0;
      cumulativeBalance += profit - fee;
      cumulativeBalances.set(tx.timestamp, cumulativeBalance);
    });

    // Determine period boundaries
    const startTs = startDate ? new Date(startDate).getTime() : allTransactions[0].timestamp;
    const endTs = endDate ? new Date(endDate).getTime() + 86400000 : Date.now();

    console.log('📊 Balance Curve Debug:');
    console.log('Initial Balance:', initialBalance);
    console.log('Period:', new Date(startTs).toLocaleDateString('en-CA'), '-', new Date(endTs).toLocaleDateString('en-CA'));
    console.log('Total all transactions:', allTransactions.length);

    // Calculate Period Start balance (balance at the START of the period)
    let periodStartBalance = trueInitialBalance;
    let lastTxBeforePeriod: any = null;
    for (const tx of allTransactions) {
      if (tx.timestamp < startTs) {
        periodStartBalance = cumulativeBalances.get(tx.timestamp) || trueInitialBalance;
        lastTxBeforePeriod = tx;
      } else {
        break;
      }
    }

    console.log('Last tx before period:', lastTxBeforePeriod ? new Date(lastTxBeforePeriod.timestamp).toLocaleDateString('en-CA') : 'none');
    console.log('Period Start Balance:', periodStartBalance);
    console.log('All cumulative balances:', Array.from(cumulativeBalances.entries()).slice(-5).map(([ts, bal]) => ({
      date: new Date(ts).toLocaleDateString('en-CA'),
      balance: bal,
    })));

    // Filter transactions within the period
    const periodTransactions = allTransactions.filter(
      (tx) => tx.timestamp >= startTs && tx.timestamp <= endTs,
    );

    // Calculate balance curve for the period
    let runningBalance = periodStartBalance;
    const dailyData = new Map<
      string,
      { balance: number; dayProfit: number; dayFee: number; count: number }
    >();

    periodTransactions.forEach((tx) => {
      const profit = tx.profit || 0;
      const fee = tx.commission || 0;
      runningBalance += profit - fee;

      const dateStr = new Date(tx.timestamp).toLocaleDateString('en-CA');

      if (!dailyData.has(dateStr)) {
        dailyData.set(dateStr, { balance: 0, dayProfit: 0, dayFee: 0, count: 0 });
      }

      const day = dailyData.get(dateStr)!;
      day.balance = runningBalance;
      day.dayProfit += profit;
      day.dayFee += fee;
      day.count += 1;
    });

    // Convert to chart format
    const chartData = Array.from(dailyData.entries())
      .map(([date, data]) => ({
        time: date,
        balance: Number(data.balance.toFixed(2)),
        dayProfit: Number(data.dayProfit.toFixed(2)),
        dayFee: Number(data.dayFee.toFixed(2)),
        tradeCount: data.count,
      }));

    console.log('✅ Final values:');
    console.log('Period Start Balance:', periodStartBalance);
    console.log('Final Balance:', runningBalance);

    return NextResponse.json({
      data: chartData,
      initialBalance: Number(trueInitialBalance.toFixed(2)),
      periodStartBalance: Number(periodStartBalance.toFixed(2)),
      finalBalance: Number(runningBalance.toFixed(2)),
      totalTransactions: periodTransactions.length,
    });
  } catch (error) {
    console.error('Error fetching balance curve:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
