import { describe, expect, it, vi } from "vitest";
import { addSampleLines, sampleOptions, sampleSubtotal, toggleSample } from "../src/lib/fragrance-samples";

const oil = {
  id: "a",
  title: "Vanilla",
  category: "Fragrance Oils",
  price: 530,
  variants: [
    { size: "100 ml", price: 530 },
    { size: "15 ml", price: 109.25 },
  ],
};
const samples = sampleOptions([oil, { ...oil, id: "b", title: "Rose" }]);

describe("Fragrance trial packs", () => {
  it("matches exact sizes, ignores invalid products and de-duplicates", () => {
    expect(
      sampleOptions([
        oil,
        oil,
        { ...oil, id: "b", isQuoteOnly: true },
        { ...oil, id: "c", moq: 2 },
        { ...oil, id: "d", stock: 0 },
        { ...oil, id: "e", variants: [{ size: "115 ml", price: 900 }] },
        { ...oil, id: "f", variants: [{ size: "15ml", price: 0 }] },
        { ...oil, id: "g", variants: [{ size: "15ml", price: 99, inStock: false }] },
      ]),
    ).toEqual([samples[0]]);
    expect(samples[0]).toMatchObject({ price: 109.25, variantLabel: "15 ml" });
    expect(sampleOptions([{ ...oil, variants: [], packagingUnit: "15ml", price: 130 }])[0].price).toBe(130);
  });
  it("enforces selection limits, permits removals and sums in paise", () => {
    expect(toggleSample([samples[0]], samples[1], 1)).toEqual([samples[0]]);
    expect(toggleSample(samples, samples[1], 2)).toEqual([samples[0]]);
    expect(sampleSubtotal(samples)).toBe(218.5);
  });
  it("sends existing cart line fields only and retains partial progress", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce(new Response())
      .mockResolvedValueOnce(new Response(null, { status: 409 }));
    const guest = vi.fn();
    expect(await addSampleLines(samples, guest, post)).toEqual([samples[0]]);
    expect(guest).not.toHaveBeenCalled();
    expect(JSON.parse(post.mock.calls[0][1].body)).toEqual({
      productId: "a",
      quantity: 1,
      variantLabel: "15 ml",
    });
  });
  it("uses guest storage on unauthenticated carts only", async () => {
    const post = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
    const guest = vi.fn();
    expect(await addSampleLines(samples, guest, post)).toEqual(samples);
    expect(post).toHaveBeenCalledTimes(1);
    expect(guest).toHaveBeenCalledTimes(2);
    guest.mockClear();
    expect(await addSampleLines(samples, guest, async () => new Response(null, { status: 403 }))).toEqual([]);
    expect(guest).not.toHaveBeenCalled();
  });
  it("never switches carts midway or automatically retries a network failure", async () => {
    const guest = vi.fn();
    const post = vi
      .fn()
      .mockResolvedValueOnce(new Response())
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect(await addSampleLines(samples, guest, post)).toEqual([samples[0]]);
    expect(
      await addSampleLines(samples, guest, async () => {
        throw Error("offline");
      }),
    ).toEqual([]);
    expect(guest).not.toHaveBeenCalled();
  });
});
