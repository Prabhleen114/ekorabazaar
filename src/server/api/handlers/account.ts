import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireCustomer } from '@/lib/auth';
import { validateBody, AddressSchema } from '@/lib/validation';
import { RouteContext } from '../types';

export async function handleGetAccountOrders(_req: NextRequest) {
  try {
    const session = await requireCustomer();
    const orders = await prisma.order.findMany({
      where: {
        customerId: session.userId,
        status: { not: 'PAYMENT_PENDING' },
      },
      include: {
        items: true,
        payments: {
          orderBy: { createdAt: 'desc' },
          select: { status: true, type: true, amount: true, provider: true, createdAt: true },
        },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        shipments: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            shipmentNumber: true,
            courierName: true,
            awbCode: true,
            trackingUrl: true,
            status: true,
            shippedAt: true,
            deliveredAt: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ orders });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('GET Orders Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleGetAddresses(_req: NextRequest) {
  try {
    const session = await requireCustomer();
    const addresses = await prisma.address.findMany({
      where: { userId: session.userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return NextResponse.json({ addresses });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('GET Addresses Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostAddress(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const rawBody = await req.json().catch(() => null);
    const validation = validateBody(AddressSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const { name, phone, line1, line2, city, state, pincode, country } = validation.data;
    const setDefault = rawBody?.setDefault === true || rawBody?.isDefault === true;

    if (!name.trim() || !line1.trim()) {
      return NextResponse.json(
        { error: 'Name and address line 1 are required' },
        { status: 400 }
      );
    }

    const existingCount = await prisma.address.count({ where: { userId: session.userId } });
    const isDefault = setDefault || existingCount === 0;

    if (isDefault) {
      await prisma.address.updateMany({
        where: { userId: session.userId },
        data: { isDefault: false },
      });
    }

    const address = await prisma.address.create({
      data: {
        userId: session.userId,
        name: name.trim().slice(0, 120),
        phone: phone.trim().slice(0, 20),
        line1: line1.trim().slice(0, 250),
        line2: line2 ? line2.trim().slice(0, 250) : null,
        city: city.trim().slice(0, 100),
        state: state.trim().slice(0, 100),
        pincode: pincode.trim(),
        country: country.trim().slice(0, 80) || 'India',
        isDefault,
      },
    });
    return NextResponse.json({ address }, { status: 201 });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('POST Address Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePatchAddress(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireCustomer();
    const { id } = await params;
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing || existing.userId !== session.userId) {
      return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    }

    const merged = {
      name: rawBody.name ?? existing.name,
      phone: rawBody.phone ?? existing.phone,
      line1: rawBody.line1 ?? existing.line1,
      line2: rawBody.line2 !== undefined ? rawBody.line2 : existing.line2,
      city: rawBody.city ?? existing.city,
      state: rawBody.state ?? existing.state,
      pincode: rawBody.pincode ?? existing.pincode,
      country: rawBody.country ?? existing.country,
    };
    const validation = validateBody(AddressSchema, merged);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    if (rawBody.isDefault === true) {
      await prisma.address.updateMany({
        where: { userId: session.userId },
        data: { isDefault: false },
      });
    }

    const address = await prisma.address.update({
      where: { id },
      data: {
        ...(rawBody.name !== undefined && { name: validation.data.name.trim().slice(0, 120) }),
        ...(rawBody.phone !== undefined && { phone: validation.data.phone.trim().slice(0, 20) }),
        ...(rawBody.line1 !== undefined && { line1: validation.data.line1.trim().slice(0, 250) }),
        ...(rawBody.line2 !== undefined && {
          line2: validation.data.line2 ? validation.data.line2.trim().slice(0, 250) : null,
        }),
        ...(rawBody.city !== undefined && { city: validation.data.city.trim().slice(0, 100) }),
        ...(rawBody.state !== undefined && { state: validation.data.state.trim().slice(0, 100) }),
        ...(rawBody.pincode !== undefined && { pincode: validation.data.pincode.trim() }),
        ...(typeof rawBody.country === 'string' && { country: rawBody.country.trim().slice(0, 80) || 'India' }),
        ...(typeof rawBody.isDefault === 'boolean' && { isDefault: rawBody.isDefault }),
      },
    });
    return NextResponse.json({ address });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('PATCH Address Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleDeleteAddress(_req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireCustomer();
    const { id } = await params;

    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing || existing.userId !== session.userId) {
      return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    }

    await prisma.address.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('DELETE Address Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
