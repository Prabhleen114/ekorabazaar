'use client'

import { useState, useRef } from 'react'
import { X, Layers, Plus, Trash2 } from 'lucide-react'
import type { AdminProductItem } from './ProductFormModal'
import BulkTierEditor, {
  TierDraftRow,
  UNIT_PRESETS,
  tiersToDraftRows,
  validateAndParseTierRows,
} from './BulkTierEditor'

interface QuickVariantRow {
  key: string
  id?: string
  size: string
  price: string
  inStock: boolean
  stock?: number
  weightKg?: number | null
  tierRows: TierDraftRow[]
}

interface QuickPricingUnitModalProps {
  product: AdminProductItem
  onClose: () => void
  onSaved: (updatedProduct: AdminProductItem) => void
}

export default function QuickPricingUnitModal({
  product,
  onClose,
  onSaved,
}: QuickPricingUnitModalProps) {
  const [sellingPrice, setSellingPrice] = useState(
    product.sellingPriceINR > 0 ? String(product.sellingPriceINR) : ''
  )
  const [mrp, setMrp] = useState(
    product.mrpINR !== null && product.mrpINR !== undefined ? String(product.mrpINR) : ''
  )
  const [moq, setMoq] = useState(String(product.moq ?? 1))
  const [unit, setUnit] = useState(product.explicitUnit || product.unit || '')

  const [baseTierRows, setBaseTierRows] = useState<TierDraftRow[]>(() =>
    tiersToDraftRows(product.wholesaleTiers)
  )

  const hadInitialVariants = Boolean(product.variants && product.variants.length > 0)
  const [variants, setVariants] = useState<QuickVariantRow[]>(() => {
    if (!product.variants || product.variants.length === 0) return []
    return product.variants.map((v, idx) => ({
      key: v.id ? `qvar-${v.id}` : `qvar-init-${idx}`,
      ...(v.id ? { id: v.id } : {}),
      size: v.size,
      price: v.priceINR > 0 ? String(v.priceINR) : '',
      inStock: v.inStock !== false,
      ...(v.stock !== undefined ? { stock: v.stock } : {}),
      ...(v.weightKg !== undefined ? { weightKg: v.weightKg } : {}),
      tierRows: tiersToDraftRows(v.tiers),
    }))
  })

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submitLockRef = useRef(false)

  const parsedSellingPreview = parseFloat(sellingPrice)
  const effectiveSellingForCalc =
    !isNaN(parsedSellingPreview) && parsedSellingPreview > 0
      ? parsedSellingPreview
      : product.sellingPriceINR

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        key: `qvar-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        size: '',
        price: prev.length === 0 && sellingPrice ? sellingPrice : '',
        inStock: true,
        tierRows: [],
      },
    ])
  }

  const updateVariant = (idx: number, patch: Partial<Omit<QuickVariantRow, 'key'>>) => {
    setVariants((prev) => {
      const next = prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
      const updated = next[idx]
      const matchesParent =
        updated?.id === product.id ||
        (idx === 0 && !prev.some((r) => r.id === product.id))
      if (patch.price !== undefined && matchesParent) {
        setSellingPrice(patch.price)
      }
      if (patch.size !== undefined && next.length === 1) {
        setUnit(patch.size)
      }
      return next
    })
  }

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitLockRef.current || saving) return
    setError('')

    const parsedSelling = parseFloat(sellingPrice)
    if (isNaN(parsedSelling) || parsedSelling <= 0) {
      setError('Selling price must be greater than ₹0.')
      return
    }

    let parsedMrp: number | null = null
    if (mrp.trim() !== '') {
      parsedMrp = parseFloat(mrp)
      if (isNaN(parsedMrp) || parsedMrp <= 0) {
        setError('MRP must be greater than ₹0.')
        return
      }
      if (parsedMrp < parsedSelling) {
        setError('MRP must be greater than or equal to Selling Price.')
        return
      }
    }

    const parsedMoq = parseInt(moq, 10)
    if (isNaN(parsedMoq) || parsedMoq < 1) {
      setError('MOQ must be 1 or greater.')
      return
    }

    const parsedBaseTiers = validateAndParseTierRows(baseTierRows, parsedSelling, 'Bulk tier')
    if (parsedBaseTiers.error) {
      setError(parsedBaseTiers.error)
      return
    }

    const parsedVariants: Array<{
      id?: string
      size: string
      price: number
      stock?: number
      inStock: boolean
      weightKg?: number | null
      tiers: ReturnType<typeof validateAndParseTierRows>['tiers']
    }> = []

    for (let i = 0; i < variants.length; i++) {
      const row = variants[i]
      const cleanSize = row.size.trim()
      if (!cleanSize) {
        setError(`Variant #${i + 1}: unit/size label is required (e.g. 1 Kg, 25 Kg).`)
        return
      }
      const parsedVarPrice = parseFloat(row.price)
      if (isNaN(parsedVarPrice) || parsedVarPrice <= 0) {
        setError(`Variant "${cleanSize}": price must be greater than ₹0.`)
        return
      }
      const parsedVarTiers = validateAndParseTierRows(
        row.tierRows,
        parsedVarPrice,
        `Variant "${cleanSize}" tier`
      )
      if (parsedVarTiers.error) {
        setError(parsedVarTiers.error)
        return
      }
      parsedVariants.push({
        ...(row.id ? { id: row.id } : {}),
        size: cleanSize,
        price: parsedVarPrice,
        ...(row.stock !== undefined ? { stock: row.stock } : {}),
        inStock: row.inStock,
        ...(row.weightKg !== undefined ? { weightKg: row.weightKg } : {}),
        tiers: parsedVarTiers.tiers,
      })
    }

    submitLockRef.current = true
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        sellingPrice: parsedSelling,
        mrp: parsedMrp,
        moq: parsedMoq,
        unit: unit.trim() || null,
        wholesaleTiers: parsedBaseTiers.tiers,
      }
      if (parsedVariants.length > 0 || hadInitialVariants) {
        payload.variants = parsedVariants
      }

      const res = await fetch(
        `/api/admin/product-management/products/${encodeURIComponent(product.id)}/pricing-unit`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update bulk tier pricing and unit')
      }
      onSaved(data.product)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save changes')
    } finally {
      submitLockRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-gray-900 truncate">
                Bulk Tier Pricing &amp; Unit
              </h2>
              <p className="text-xs text-gray-500 truncate" title={product.title}>
                {product.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200"
            aria-label="Close bulk tier and unit editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
            >
              {error}
            </div>
          )}

          {/* Unit / Pack Size & Base Pricing */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="quick-unit-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1"
                >
                  Unit / Pack Size {variants.length > 1 ? '(Base / Default)' : ''}
                </label>
                <input
                  id="quick-unit-input"
                  type="text"
                  value={unit}
                  onChange={(e) => {
                    const val = e.target.value
                    setUnit(val)
                    if (variants.length === 1) {
                      setVariants((prev) => prev.map((r, i) => (i === 0 ? { ...r, size: val } : r)))
                    }
                  }}
                  placeholder="e.g. 1 Kg, 500 g, 100 ml, 1 Litre, 100 pcs, Set of 12 pcs"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {UNIT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setUnit(preset)
                        if (variants.length === 1) {
                          setVariants((prev) =>
                            prev.map((r, i) => (i === 0 ? { ...r, size: preset } : r))
                          )
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                        unit.trim().toLowerCase() === preset.toLowerCase()
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="quick-selling-price"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Base Selling Price (₹) *
                </label>
                <input
                  id="quick-selling-price"
                  type="number"
                  min="1"
                  step="any"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm font-semibold border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="quick-mrp" className="block text-xs font-medium text-gray-600 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    id="quick-mrp"
                    type="number"
                    min="1"
                    step="any"
                    value={mrp}
                    onChange={(e) => setMrp(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label htmlFor="quick-moq" className="block text-xs font-medium text-gray-600 mb-1">
                    MOQ
                  </label>
                  <input
                    id="quick-moq"
                    type="number"
                    min="1"
                    step="1"
                    value={moq}
                    onChange={(e) => setMoq(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Base / Single-Unit Bulk Tier Pricing */}
          <BulkTierEditor
            rows={baseTierRows}
            basePriceINR={effectiveSellingForCalc}
            onChange={setBaseTierRows}
            title={
              variants.length > 1
                ? 'Default / Base Product Bulk Tiers'
                : 'Bulk Tier Pricing (Quantity Discounts)'
            }
          />

          {/* Variants & Per-Variant Unit + Bulk Tier Pricing */}
          <div className="p-4 rounded-xl bg-orange-50/40 border border-orange-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                  Pack Variants, Units &amp; Variant Bulk Tiers ({variants.length})
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Modify each pack variant&apos;s unit label, price, and its own bulk quantity tiers.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-orange-700 text-xs font-semibold hover:bg-orange-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Variant
              </button>
            </div>

            {variants.map((row, idx) => {
              const varPriceNum = parseFloat(row.price)
              const validVarPrice = !isNaN(varPriceNum) && varPriceNum > 0 ? varPriceNum : 0
              return (
                <div
                  key={row.key}
                  className="p-3 rounded-lg bg-white border border-gray-200 space-y-2.5"
                >
                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-6">
                      <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                        Variant Unit / Label *
                      </label>
                      <input
                        type="text"
                        value={row.size}
                        onChange={(e) => updateVariant(idx, { size: e.target.value })}
                        placeholder="e.g. 1 Kg, 5 Kg, 25 Kg"
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                    <div className="col-span-5">
                      <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                        Variant Price (₹) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={row.price}
                        onChange={(e) => updateVariant(idx, { price: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                    <div className="col-span-1 flex justify-end pb-0.5">
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        aria-label={`Remove variant ${row.size || idx + 1}`}
                        className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <BulkTierEditor
                    compact
                    rows={row.tierRows}
                    basePriceINR={validVarPrice}
                    onChange={(nextRows) => updateVariant(idx, { tierRows: nextRows })}
                    title={`Bulk Tiers for ${row.size || `Variant #${idx + 1}`}`}
                  />
                </div>
              )
            })}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Pricing & Unit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
