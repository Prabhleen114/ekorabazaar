import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  calculateWeightBasedShipping,
  isGlassItem,
  resolveItemUnitWeightKg,
  GLASS_PACKAGING_WEIGHT_KG,
} from '@/lib/shipping';
import {
  computeShiprocketParcelDimensions,
  resolveShiprocketBillingEmail,
  clearShiprocketTokenCache,
  trackShipment,
  createShiprocketOrder,
  ShiprocketApiError,
} from '@/lib/shiprocket';

describe('Report #04 — Shipping & Delivery Forensic Fixes', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    clearShiprocketTokenCache();
    process.env.SHIPROCKET_EMAIL = 'test@ekorabazaar.in';
    process.env.SHIPROCKET_PASSWORD = 'secret';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...origEnv };
  });

  it('S-01: weightIncludesGlass prevents double-counting +50g glass packaging weight', () => {
    const resolvedUnit = resolveItemUnitWeightKg({
      product: { title: '300ml Amber Glass Jar with Metal Lid', weightKg: 0.3 },
    });
    expect(resolvedUnit).toBeCloseTo(0.3 + GLASS_PACKAGING_WEIGHT_KG, 4);

    const safeCalc = calculateWeightBasedShipping({
      items: [{ weightKg: resolvedUnit, quantity: 2, isGlass: true, weightIncludesGlass: true }],
      shippingMethod: 'STANDARD',
      country: 'India',
    });
    expect(safeCalc.totalWeightKg).toBeCloseTo(resolvedUnit * 2, 4);

    // Without weightIncludesGlass, callers providing raw unpadded weight still get +50g per unit
    const rawCalc = calculateWeightBasedShipping({
      items: [{ weightKg: 0.3, quantity: 2, isGlass: true }],
      shippingMethod: 'STANDARD',
      country: 'India',
    });
    expect(rawCalc.totalWeightKg).toBeCloseTo(resolvedUnit * 2, 4);
  });

  it('S-02: glass jars/bottles with metal/aluminium/plastic closures remain classified as glass', () => {
    expect(
      isGlassItem({ product: { title: '300ml Amber Glass Jar with Metal Lid' } })
    ).toBe(true);
    expect(
      isGlassItem({ product: { title: '100ml Glass Bottle with Aluminium Cap' } })
    ).toBe(true);
    expect(
      isGlassItem({ product: { title: '10ml Glass Dropper Bottle with Plastic Dropper' } })
    ).toBe(true);
  });

  it('S-04: computeShiprocketParcelDimensions rebalances tall stacks into realistic master cartons', () => {
    // 50 units of 15x10x5 would stack to 250cm vertically without rebalancing
    const dims = computeShiprocketParcelDimensions({
      maxLength: 15,
      maxBreadth: 10,
      maxHeight: 5,
      totalVolumeCm3: 15 * 10 * 5 * 50,
    });
    expect(dims.height).toBeLessThanOrEqual(60);
    expect(dims.length * dims.breadth * dims.height).toBeGreaterThanOrEqual(15 * 10 * 5 * 50);

    // Single small item stays compact
    const single = computeShiprocketParcelDimensions({
      maxLength: 15,
      maxBreadth: 10,
      maxHeight: 5,
      totalVolumeCm3: 15 * 10 * 5,
    });
    expect(single).toEqual({ length: 15, breadth: 10, height: 5 });
  });

  it('S-05: resolveShiprocketBillingEmail never leaks synthetic .local guest emails', () => {
    expect(
      resolveShiprocketBillingEmail(undefined, 'guest_1234@guest.ekorabazaar.local')
    ).toBe('orders@ekorabazaar.in');
    expect(
      resolveShiprocketBillingEmail('guest_99@guest.ekorabazaar.local', 'guest_99@guest.ekorabazaar.local')
    ).toBe('orders@ekorabazaar.in');
    expect(
      resolveShiprocketBillingEmail('buyer@example.com', 'guest_99@guest.ekorabazaar.local')
    ).toBe('buyer@example.com');
  });

  it('S-06: trackShipment URL-encodes AWB IDs and refreshes token once on 401', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(JSON.stringify({ token: 'tok-fresh' }), { status: 200 });
      }
      if (url.includes('/courier/track/awb/')) {
        expect(url).toContain('AWB%20123%2F45');
        if (fetchMock.mock.calls.filter((c) => String(c[0]).includes('/track/')).length === 1) {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response(JSON.stringify({ tracking_data: { track_status: 1 } }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    });

    const data = await trackShipment('AWB 123/45');
    expect(data).toEqual({ tracking_data: { track_status: 1 } });
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/auth/login')).length).toBe(2);
  });

  it('S-06: createShiprocketOrder distinguishes deterministic 4xx vs ambiguous 5xx/timeout errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(JSON.stringify({ token: 'tok-1' }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'Bad pincode' }), { status: 422 });
    });

    await expect(createShiprocketOrder({ order_id: 'ord-1' })).rejects.toMatchObject({
      name: 'ShiprocketApiError',
      statusCode: 422,
      ambiguous: false,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(JSON.stringify({ token: 'tok-1' }), { status: 200 });
      }
      throw new DOMException('Timed out', 'TimeoutError');
    });

    try {
      await createShiprocketOrder({ order_id: 'ord-2' });
      expect.unreachable('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ShiprocketApiError);
      expect((err as ShiprocketApiError).ambiguous).toBe(true);
    }
  });
});
