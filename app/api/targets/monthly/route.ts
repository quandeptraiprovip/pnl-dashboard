import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db/mongodb';
import { MonthlyTarget } from '@/lib/db/schemas';

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    await dbConnect();

    const targets = await MonthlyTarget.find({ userId }).sort({ yearMonth: -1 }).lean();

    return NextResponse.json({ targets });
  } catch (error) {
    console.error('Error fetching monthly targets:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, yearMonth, targetAmount } = body;

    if (!userId || !yearMonth || targetAmount === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, yearMonth, targetAmount' },
        { status: 400 },
      );
    }

    await dbConnect();

    const target = await MonthlyTarget.findOneAndUpdate(
      { userId, yearMonth },
      { userId, yearMonth, targetAmount },
      { upsert: true, new: true },
    );

    return NextResponse.json({ target });
  } catch (error) {
    console.error('Error creating/updating monthly target:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, yearMonth, targetAmount } = body;

    if (!userId || !yearMonth || targetAmount === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, yearMonth, targetAmount' },
        { status: 400 },
      );
    }

    await dbConnect();

    const target = await MonthlyTarget.findOneAndUpdate(
      { userId, yearMonth },
      { targetAmount },
      { new: true },
    );

    if (!target) {
      return NextResponse.json({ error: 'Target not found' }, { status: 404 });
    }

    return NextResponse.json({ target });
  } catch (error) {
    console.error('Error updating monthly target:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}
