import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { authorize } from '@/lib/auth';
import { handleApiError } from '@/lib/api-utils';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authorize(request);
    if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { id } = await params;

    const batches = await db.batch.findMany({
      where: { itemId: id },
      orderBy: { receiptDate: 'asc' },
    });

    return NextResponse.json({ batches });
  } catch (error) {
    return handleApiError(error);
  }
}
