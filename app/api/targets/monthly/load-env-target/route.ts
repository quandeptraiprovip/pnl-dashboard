import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import dbConnect from '@/lib/db/mongodb';
import { MonthlyTarget, Transaction } from '@/lib/db/schemas';

async function getMonthStartBalance(userId: string): Promise<number> {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    // Get current balance from MEXC Futures
    const timestamp = Date.now();
    const apiKey = process.env.MEXC_API_KEY || '';
    const apiSecret = process.env.MEXC_API_SECRET || '';
    const paramString = '';

    const signatureMessage = apiKey + timestamp + paramString;
    const signature = crypto
      .createHmac('sha256', apiSecret)
      .update(signatureMessage)
      .digest('hex');

    const response = await fetch('https://contract.mexc.com/api/v1/private/account/assets', {
      method: 'GET',
      headers: {
        'ApiKey': apiKey,
        'Request-Time': timestamp.toString(),
        'Signature': signature,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`MEXC API error: ${response.statusText}`);
    }

    const data = await response.json();
    console.log('MEXC balance response:', data);

    if (!data.success || !data.data) {
      throw new Error(`Failed to fetch balance: ${data.message}`);
    }

    const usdtAsset = data.data.find((a: any) => a.currency === 'USDT');
    if (!usdtAsset) {
      throw new Error('USDT asset not found');
    }

    const currentBalance = Number(usdtAsset.cashBalance || 0);

    // Get total PnL this month to calculate starting balance
    const txs = await Transaction.find({
      userId,
      side: { $in: [2, 4] },
      timestamp: { $gte: startOfMonth },
    }).lean();

    const monthPnl = txs.reduce((sum, tx) => sum + ((tx.profit || 0) - (tx.commission || 0)), 0);
    const startingBalance = currentBalance - monthPnl;

    return startingBalance;
  } catch (error) {
    console.error('Error calculating month start balance:', error);
    throw error;
  }
}

export async function POST() {
  try {
    console.log('🔍 Starting load-env-target...');
    console.log('MONTHLY_TARGET_PERCENT:', process.env.MONTHLY_TARGET_PERCENT);
    console.log('MEXC_API_KEY set:', !!process.env.MEXC_API_KEY);
    console.log('MEXC_API_SECRET set:', !!process.env.MEXC_API_SECRET);

    const targetPercent = process.env.MONTHLY_TARGET_PERCENT
      ? Number(process.env.MONTHLY_TARGET_PERCENT)
      : null;

    if (!targetPercent || targetPercent <= 0) {
      return NextResponse.json(
        { error: 'MONTHLY_TARGET_PERCENT not set or invalid in environment' },
        { status: 400 }
      );
    }

    console.log('✅ Target percent:', targetPercent);

    await dbConnect();
    console.log('✅ DB connected');

    const userId = 'default-user';
    const now = new Date();
    const yearMonth = now.toLocaleDateString('en-CA').slice(0, 7);

    console.log('📊 Getting month start balance...');
    // Get starting balance of this month
    const startingBalance = await getMonthStartBalance(userId);
    console.log('✅ Starting balance:', startingBalance);

    const targetAmount = Number((startingBalance * (targetPercent / 100)).toFixed(2));
    console.log('✅ Target amount:', targetAmount);

    // Create or update target for current month
    const target = await MonthlyTarget.findOneAndUpdate(
      { userId, yearMonth },
      { userId, yearMonth, targetAmount },
      { upsert: true, new: true }
    );

    console.log('✅ Target saved:', target);

    return NextResponse.json({
      message: 'Monthly target loaded from environment',
      yearMonth,
      startingBalance,
      targetPercent,
      targetAmount,
      target,
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Internal server error';
    const errorStack = error instanceof Error ? error.stack : '';
    console.error('❌ Error loading env target:', errorMsg);
    console.error('Stack:', errorStack);
    return NextResponse.json(
      {
        error: errorMsg,
        details: errorStack
      },
      { status: 500 }
    );
  }
}
