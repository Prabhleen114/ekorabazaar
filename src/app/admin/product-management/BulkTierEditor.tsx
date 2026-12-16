'use client'

import { Plus, Trash2, Sparkles } from 'lucide-react'

export interface AdminWholesaleTier {
  minQty: number
  maxQty: number | null
  price: number
  discountPct: number
}

export interface TierDraftRow {
  key: string
  minQty: string
  maxQty: string
  price: string
}

export const UNIT_PRESETS = [
  '100 g',
  '250 g',
  '500 g',
  '1 Kg',
  '5 Kg',
  '10 Kg',
  '25 Kg',
  '100 ml',
  '500 ml',
  '1 Litre',
  '1 pc',
  'Set of 10 pcs',
]

export function makeTierDraftKey(suffix = ''): string {
  return `tier-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${suffix}`
}

export function tiersToDraftRows(tiers?: AdminWholesaleTier[] | null): TierDraftRow[] {
  if (!Array.isArray(tiers) || tiers.length === 0) return []
  return tiers.map((t, idx) => ({
    key: `tier-init-${idx}-${t.minQty}`,
    minQty: String(t.minQty ?? 1),
    maxQty: t.maxQty !== null && t.maxQty !== undefined ? String(t.maxQty) : '',
    price: t.price > 0 ? String(t.price) : '',
  }))
}

export function computeDiscountPct(basePriceINR: number, tierPriceINR: number): number {
  if (!Number.isFinite(basePriceINR) || basePriceINR <= 0) return 0
  if (!Number.isFinite(tierPriceINR) || tierPriceINR <= 0 || tierPriceINR >= basePriceINR) return 0
  return Number((((basePriceINR - tierPriceINR) / basePriceINR) * 100).toFixed(1))
}

export function validateAndParseTierRows(
  rows: TierDraftRow[],
  basePriceINR: number,
  contextLabel = 'Bulk tier'
): { error?: string; tiers: AdminWholesaleTier[] } {
  const parsed: AdminWholesaleTier[] = []
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const minQty = parseInt(row.minQty, 10)
    if (isNaN(minQty) || minQty < 1) {
      return { error: `${contextLabel} #${i + 1}: Min Qty must be at least 1.`, tiers: [] }
    }
    let maxQty: number | null = null
    if (row.maxQty.trim() !== '') {
      const parsedMax = parseInt(row.maxQty, 10)
      if (isNaN(parsedMax) || parsedMax < minQty) {
        return {
          error: `${contextLabel} #${i + 1}: Max Qty must be blank (unlimited) or >= Min Qty (${minQty}).`,
          tiers: [],
        }
      }
      maxQty = parsedMax
    }
    const price = parseFloat(row.price)
    if (isNaN(price) || price <= 0) {
      return { error: `${contextLabel} #${i + 1}: Tier price must be greater than ₹0.`, tiers: [] }
    }
    const cleanPrice = price % 1 === 0 ? Math.round(price) : Number(price.toFixed(2))
    parsed.push({
      minQty,
      maxQty,
      price: cleanPrice,
      discountPct: computeDiscountPct(basePriceINR, cleanPrice),
    })
  }
  parsed.sort((a, b) => a.minQty - b.minQty)
  return { tiers: parsed }
}

interface BulkTierEditorProps {
  rows: TierDraftRow[]
  basePriceINR: number
  onChange: (nextRows: TierDraftRow[]) => void
  compact?: boolean
  title?: string
}

export default function BulkTierEditor({
  rows,
  basePriceINR,
  onChange,
  compact = false,
  title = 'Bulk Tier Pricing (Quantity Discounts)',
}: BulkTierEditorProps) {
  const handleAddTier = () => {
    const last = rows[rows.length - 1]
    const lastMax = last && last.maxQty.trim() ? parseInt(last.maxQty, 10) : NaN
    const lastMin = last && last.minQty.trim() ? parseInt(last.minQty, 10) : NaN
    const nextMin =
      !isNaN(lastMax) && lastMax >= 1
        ? lastMax + 1
        : !isNaN(lastMin) && lastMin >= 1
        ? lastMin >= 10
          ? lastMin * 2
          : 10
        : rows.length === 0
        ? 10
        : 25
    const suggestedPrice =
      basePriceINR > 0
        ? String(Math.max(1, Math.round(basePriceINR * (rows.length === 0 ? 0.95 : 0.9))))
        : ''
    onChange([
      ...rows,
      {
        key: makeTierDraftKey(),
        minQty: String(nextMin),
        maxQty: '',
        price: suggestedPrice,
      },
    ])
  }

  const handleApplyPresetSlabs = () => {
    if (basePriceINR <= 0) return
    const p1 = Math.max(1, Math.round(basePriceINR))
    const p2 = Math.max(1, Math.round(basePriceINR * 0.95))
    const p3 = Math.max(1, Math.round(basePriceINR * 0.9))
    onChange([
      { key: makeTierDraftKey('-1'), minQty: '1', maxQty: '9', price: String(p1) },
      { key: makeTierDraftKey('-2'), minQty: '10', maxQty: '49', price: String(p2) },
      { key: makeTierDraftKey('-3'), minQty: '50', maxQty: '', price: String(p3) },
    ])
  }

  const updateRow = (idx: number, patch: Partial<Omit<TierDraftRow, 'key'>>) => {
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  const removeRow = (idx: number) => {
    onChange(rows.filter((_, i) => i !== idx))
  }

  return (
    <div
      className={
        compact
          ? 'p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2'
          : 'p-4 rounded-xl bg-indigo-50/40 border border-indigo-100 space-y-3'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">{title}</h4>
          {!compact && (
            <p className="text-[11px] text-gray-500 mt-0.5">
              Set quantity slabs and discounted ₹ unit prices. Leave Max Qty blank for unlimited (e.g. 50+).
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {rows.length === 0 && basePriceINR > 0 && (
            <button
              type="button"
              onClick={handleApplyPresetSlabs}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-50 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              Auto 10+ / 50+ Slabs
            </button>
          )}
          <button
            type="button"
            onClick={handleAddTier}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-gray-300 text-gray-800 text-[11px] font-semibold hover:bg-gray-50 transition-colors"
          >
            <Plus className="w-3 h-3" />
            Add Tier
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-[11px] text-gray-500 italic">
          No bulk tiers configured — buyers pay the standard selling price for all quantities.
        </p>
      ) : (
        <div className="space-y-1.5">
          {rows.map((row, idx) => {
            const parsedPrice = parseFloat(row.price)
            const discPct =
              !isNaN(parsedPrice) && parsedPrice > 0
                ? computeDiscountPct(basePriceINR, parsedPrice)
                : 0
            return (
              <div
                key={row.key}
                className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg bg-white border border-gray-200"
              >
                <div className="col-span-3">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                    Min Qty *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.minQty}
                    onChange={(e) => updateRow(idx, { minQty: e.target.value })}
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                    Max Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.maxQty}
                    onChange={(e) => updateRow(idx, { maxQty: e.target.value })}
                    placeholder="∞"
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={row.price}
                    onChange={(e) => updateRow(idx, { price: e.target.value })}
                    placeholder="e.g. 220"
                    className="w-full px-2 py-1 text-xs font-semibold border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                    Disc %
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    step="0.1"
                    value={discPct > 0 ? String(discPct) : ''}
                    placeholder="0"
                    disabled={basePriceINR <= 0}
                    onChange={(e) => {
                      const pct = parseFloat(e.target.value)
                      if (e.target.value === '') {
                        updateRow(idx, { price: basePriceINR > 0 ? String(basePriceINR) : '' })
                        return
                      }
                      if (!isNaN(pct) && pct >= 0 && pct < 100 && basePriceINR > 0) {
                        const computed = Math.max(1, Math.round(basePriceINR * (1 - pct / 100)))
                        updateRow(idx, { price: String(computed) })
                      }
                    }}
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded-md bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="col-span-1 flex justify-end pb-0.5">
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    aria-label={`Remove bulk tier ${idx + 1}`}
                    title="Remove tier"
                    className="p-1 rounded-md text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
