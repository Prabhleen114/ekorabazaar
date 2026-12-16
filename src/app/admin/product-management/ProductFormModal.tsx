'use client'

import { useState, useRef, useMemo } from 'react'
import {
  X,
  Upload,
  Image as ImageIcon,
  Star,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { DEPARTMENTS, getDepartmentForCategory } from '@/lib/taxonomy'
import BulkTierEditor, {
  AdminWholesaleTier,
  TierDraftRow,
  UNIT_PRESETS,
  tiersToDraftRows,
  validateAndParseTierRows,
} from './BulkTierEditor'

export interface CategoryOption {
  name: string
  slug: string
  count: number
}

export interface AdminProductVariant {
  id?: string
  size: string
  priceINR: number
  inStock: boolean
  stock?: number
  weightKg?: number | null
  tiers?: AdminWholesaleTier[]
}

interface VariantDraftRow {
  key: string
  id?: string
  size: string
  price: string
  stock: string
  inStock: boolean
  weightKg: string
  tierRows: TierDraftRow[]
  showTiers: boolean
}

export interface AdminProductItem {
  id: string
  title: string
  description: string
  category: string
  source: string
  status: string
  isActive: boolean
  isLiveOnStorefront: boolean
  stock: number
  moq: number
  unit?: string | null
  explicitUnit?: string | null
  wholesaleTiers?: AdminWholesaleTier[]
  lengthCm?: number | null
  breadthCm?: number | null
  heightCm?: number | null
  weightKg?: number | null
  sellingPriceINR: number
  mrpINR: number | null
  imageUrl: string
  images: string[]
  variants?: AdminProductVariant[]
  sellerId: string | null
  sellerName: string
  inDb: boolean
  createdAt?: string | null
  updatedAt: string | null
}

interface ProductFormModalProps {
  mode: 'create' | 'edit'
  product?: AdminProductItem | null
  categories: CategoryOption[]
  defaultCategory?: string
  onClose: () => void
  onSaved: (savedProduct: AdminProductItem, mode: 'create' | 'edit') => void
  onRequestDelete?: (product: AdminProductItem) => void
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `adm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function parseOptionalPositiveFloat(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = parseFloat(trimmed)
  return isNaN(num) ? NaN : num
}

export default function ProductFormModal({
  mode,
  product = null,
  categories,
  defaultCategory,
  onClose,
  onSaved,
  onRequestDelete,
}: ProductFormModalProps) {
  const isEdit = mode === 'edit' && Boolean(product)

  const initialCategory = useMemo(() => {
    if (isEdit && product?.category) return product.category
    if (defaultCategory && defaultCategory !== 'ALL') return defaultCategory
    return categories[0]?.name || 'General Silicone Moulds'
  }, [isEdit, product, defaultCategory, categories])

  const initialDepartment = useMemo(() => {
    return getDepartmentForCategory(initialCategory) || 'ALL'
  }, [initialCategory])

  const [title, setTitle] = useState(isEdit && product ? product.title : '')
  const [selectedDepartment, setSelectedDepartment] = useState(initialDepartment)
  const [category, setCategory] = useState(initialCategory)
  const [mrp, setMrp] = useState(
    isEdit && product && product.mrpINR !== null && product.mrpINR !== undefined
      ? String(product.mrpINR)
      : ''
  )
  const [sellingPrice, setSellingPrice] = useState(
    isEdit && product && product.sellingPriceINR > 0 ? String(product.sellingPriceINR) : ''
  )
  const [stock, setStock] = useState(isEdit && product ? String(product.stock ?? 0) : '0')
  const [moq, setMoq] = useState(isEdit && product ? String(product.moq ?? 1) : '1')
  const [unit, setUnit] = useState(
    isEdit && product ? product.explicitUnit || product.unit || '' : ''
  )
  const [baseTierRows, setBaseTierRows] = useState<TierDraftRow[]>(() =>
    isEdit && product ? tiersToDraftRows(product.wholesaleTiers) : []
  )
  const [description, setDescription] = useState(isEdit && product ? product.description || '' : '')
  const [featureInput, setFeatureInput] = useState('')
  const [isActive, setIsActive] = useState(
    isEdit && product ? product.status !== 'REJECTED' : true
  )
  const [status, setStatus] = useState(
    isEdit && product && product.status === 'REJECTED' ? 'REJECTED' : 'PUBLISHED'
  )
  const hadInitialVariants = Boolean(isEdit && product?.variants && product.variants.length > 0)
  const [variants, setVariants] = useState<VariantDraftRow[]>(() => {
    if (!isEdit || !product?.variants || product.variants.length === 0) return []
    return product.variants.map((v, idx) => ({
      key: v.id ? `var-${v.id}` : `var-init-${idx}`,
      ...(v.id ? { id: v.id } : {}),
      size: v.size,
      price: v.priceINR > 0 ? String(v.priceINR) : '',
      stock: v.stock !== undefined && v.stock !== null ? String(v.stock) : '',
      inStock: v.inStock !== false,
      weightKg: v.weightKg && v.weightKg > 0 ? String(v.weightKg) : '',
      tierRows: tiersToDraftRows(v.tiers),
      showTiers: Boolean(v.tiers && v.tiers.length > 1),
    }))
  })
  const [images, setImages] = useState<string[]>(() => {
    if (!isEdit || !product) return []
    if (product.images && product.images.length > 0) return [...product.images]
    return product.imageUrl && product.imageUrl !== '/og-image.jpg' ? [product.imageUrl] : []
  })
  const [newImageUrl, setNewImageUrl] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [savingProduct, setSavingProduct] = useState(false)
  const [error, setError] = useState('')
  const [previewPendingUrl, setPreviewPendingUrl] = useState<string | null>(null)

  const [showSpecs, setShowSpecs] = useState(
    Boolean(
      isEdit &&
        product &&
        (product.lengthCm || product.breadthCm || product.heightCm || product.weightKg)
    )
  )
  const [lengthCm, setLengthCm] = useState(
    isEdit && product?.lengthCm ? String(product.lengthCm) : ''
  )
  const [breadthCm, setBreadthCm] = useState(
    isEdit && product?.breadthCm ? String(product.breadthCm) : ''
  )
  const [heightCm, setHeightCm] = useState(
    isEdit && product?.heightCm ? String(product.heightCm) : ''
  )
  const [weightKg, setWeightKg] = useState(
    isEdit && product?.weightKg ? String(product.weightKg) : ''
  )

  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey())
  const submitLockRef = useRef(false)
  const addFileInputRef = useRef<HTMLInputElement | null>(null)
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null)
  const [replaceTargetIdx, setReplaceTargetIdx] = useState<number | null>(null)

  const availableCategories = useMemo(() => {
    const allNames = new Set<string>(categories.map((c) => c.name))
    for (const dept of DEPARTMENTS) {
      for (const sub of dept.subcategories) allNames.add(sub)
    }
    if (category) allNames.add(category)

    const allSorted = Array.from(allNames).sort((a, b) => a.localeCompare(b))
    if (selectedDepartment === 'ALL') return allSorted

    const deptObj = DEPARTMENTS.find((d) => d.name === selectedDepartment)
    if (!deptObj) return allSorted
    const deptSet = new Set(deptObj.subcategories)
    if (category && getDepartmentForCategory(category) === selectedDepartment) {
      deptSet.add(category)
    }
    return allSorted.filter((name) => deptSet.has(name))
  }, [categories, selectedDepartment, category])

  const handleDepartmentChange = (deptName: string) => {
    setSelectedDepartment(deptName)
    if (deptName !== 'ALL') {
      const deptObj = DEPARTMENTS.find((d) => d.name === deptName)
      if (deptObj && deptObj.subcategories.length > 0 && !deptObj.subcategories.includes(category)) {
        setCategory(deptObj.subcategories[0])
      }
    }
  }

  const handleCategoryChange = (catName: string) => {
    setCategory(catName)
    const parentDept = getDepartmentForCategory(catName)
    if (parentDept && selectedDepartment !== 'ALL' && parentDept !== selectedDepartment) {
      setSelectedDepartment(parentDept)
    }
  }

  const uploadImageFile = async (file: File): Promise<string> => {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error(`"${file.name}" exceeds the 5MB limit.`)
    }
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name)
    if (!validTypes.includes((file.type || '').toLowerCase()) && !extOk) {
      throw new Error('Only JPG, JPEG, PNG, and WEBP images are allowed.')
    }

    const localPreview = URL.createObjectURL(file)
    setPreviewPendingUrl(localPreview)

    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload image')
      }
      return data.url
    } finally {
      URL.revokeObjectURL(localPreview)
      setPreviewPendingUrl(null)
    }
  }

  const handleAddImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return

    setUploadingImage(true)
    setError('')
    try {
      let currentCount = images.length
      for (const file of files) {
        if (currentCount >= 15) {
          throw new Error('Maximum 15 images allowed per product.')
        }
        const url = await uploadImageFile(file)
        currentCount += 1
        setImages((prev) => Array.from(new Set([...prev, url])))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleReplaceImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const targetIdx = replaceTargetIdx
    e.target.value = ''
    setReplaceTargetIdx(null)
    if (!file || targetIdx === null) return

    setUploadingImage(true)
    setError('')
    try {
      const url = await uploadImageFile(file)
      setImages((prev) => prev.map((img, idx) => (idx === targetIdx ? url : img)))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to replace image')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim()
    if (!trimmed) return
    if (!trimmed.startsWith('/') && !/^https?:\/\//i.test(trimmed)) {
      setError('Image URL must start with http://, https://, or /')
      return
    }
    if (images.length >= 15) {
      setError('Maximum 15 images allowed per product.')
      return
    }
    setError('')
    setImages((prev) => Array.from(new Set([...prev, trimmed])))
    setNewImageUrl('')
  }

  const makePrimaryImage = (idx: number) => {
    setImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev
      const chosen = prev[idx]
      return [chosen, ...prev.filter((_, i) => i !== idx)]
    })
  }

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleAddFeatureBullet = () => {
    const trimmed = featureInput.trim()
    if (!trimmed) return
    setDescription((prev) => {
      const cleanPrev = prev.trimEnd()
      if (!cleanPrev) return `Features:\n- ${trimmed}`
      if (/^features\s*:/im.test(cleanPrev)) return `${cleanPrev}\n- ${trimmed}`
      return `${cleanPrev}\n\nFeatures:\n- ${trimmed}`
    })
    setFeatureInput('')
  }

  const handleAddVariantRow = () => {
    setVariants((prev) => [
      ...prev,
      {
        key: `var-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        size: '',
        price: prev.length === 0 && sellingPrice ? sellingPrice : '',
        stock: '',
        inStock: true,
        weightKg: '',
        tierRows: [],
        showTiers: false,
      },
    ])
  }

  const handleUpdateVariantRow = (
    idx: number,
    patch: Partial<Omit<VariantDraftRow, 'key'>>
  ) => {
    setVariants((prev) => {
      const next = prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
      const updated = next[idx]
      const matchesParent =
        (isEdit && product && updated?.id === product.id) ||
        (idx === 0 && !prev.some((r) => isEdit && product && r.id === product.id))
      if (patch.price !== undefined && matchesParent) {
        setSellingPrice(patch.price)
      }
      if (patch.size !== undefined && next.length === 1) {
        setUnit(patch.size)
      }
      return next
    })
  }

  const handleRemoveVariantRow = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitLockRef.current || savingProduct) return
    setError('')

    if (!title.trim()) {
      setError('Product name is required.')
      return
    }
    if (!category.trim()) {
      setError('Category is required.')
      return
    }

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

    const parsedStock = parseInt(stock, 10)
    if (isNaN(parsedStock) || parsedStock < 0) {
      setError('Stock must be 0 or greater.')
      return
    }

    const parsedMoq = parseInt(moq, 10)
    if (isNaN(parsedMoq) || parsedMoq < 1) {
      setError('Minimum Order Quantity (MOQ) must be 1 or greater.')
      return
    }

    const parsedLength = parseOptionalPositiveFloat(lengthCm)
    const parsedBreadth = parseOptionalPositiveFloat(breadthCm)
    const parsedHeight = parseOptionalPositiveFloat(heightCm)
    const parsedWeight = parseOptionalPositiveFloat(weightKg)

    for (const [label, val] of [
      ['Length', parsedLength],
      ['Breadth', parsedBreadth],
      ['Height', parsedHeight],
      ['Weight', parsedWeight],
    ] as const) {
      if (val !== null && (isNaN(val) || val <= 0)) {
        setError(`${label} must be greater than 0.`)
        return
      }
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
      tiers?: AdminWholesaleTier[]
    }> = []

    for (let i = 0; i < variants.length; i++) {
      const row = variants[i]
      const cleanSize = row.size.trim()
      if (!cleanSize) {
        setError(`Variant #${i + 1}: size/label is required (e.g. 1 Kg, 5 Kg, 25 Kg).`)
        return
      }
      const parsedVarPrice = parseFloat(row.price)
      if (isNaN(parsedVarPrice) || parsedVarPrice <= 0) {
        setError(`Variant "${cleanSize}": price must be greater than ₹0.`)
        return
      }
      let parsedVarStock: number | undefined
      if (row.stock.trim() !== '') {
        const s = parseInt(row.stock, 10)
        if (isNaN(s) || s < 0) {
          setError(`Variant "${cleanSize}": stock must be 0 or greater.`)
          return
        }
        parsedVarStock = s
      }
      const parsedVarWeight = parseOptionalPositiveFloat(row.weightKg)
      if (parsedVarWeight !== null && (isNaN(parsedVarWeight) || parsedVarWeight <= 0)) {
        setError(`Variant "${cleanSize}": weight must be greater than 0.`)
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
        ...(parsedVarStock !== undefined ? { stock: parsedVarStock } : {}),
        inStock: row.inStock,
        ...(parsedVarWeight !== null ? { weightKg: parsedVarWeight } : {}),
        tiers: parsedVarTiers.tiers,
      })
    }

    submitLockRef.current = true
    setSavingProduct(true)
    try {
      const endpoint = isEdit && product
        ? `/api/admin/product-management/products/${encodeURIComponent(product.id)}`
        : '/api/admin/product-management/products'

      const payload: Record<string, unknown> = {
        title: title.trim(),
        category: category.trim(),
        sellingPrice: parsedSelling,
        mrp: parsedMrp,
        stock: parsedStock,
        moq: parsedMoq,
        unit: unit.trim() || null,
        wholesaleTiers: parsedBaseTiers.tiers,
        lengthCm: parsedLength,
        breadthCm: parsedBreadth,
        heightCm: parsedHeight,
        weightKg: parsedWeight,
        description,
        isActive,
        status,
        images,
        imageUrl: images[0] || null,
      }

      if (parsedVariants.length > 0 || hadInitialVariants) {
        payload.variants = parsedVariants
      }

      if (!isEdit) {
        payload.idempotencyKey = idempotencyKeyRef.current
      }

      const res = await fetch(endpoint, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || (isEdit ? 'Failed to update product' : 'Failed to create product'))
      }

      onSaved(data.product, isEdit ? 'edit' : 'create')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product')
    } finally {
      submitLockRef.current = false
      setSavingProduct(false)
    }
  }

  const parsedMrpPreview = parseFloat(mrp)
  const parsedSellPreview = parseFloat(sellingPrice)
  const discountPctPreview =
    !isNaN(parsedMrpPreview) &&
    !isNaN(parsedSellPreview) &&
    parsedMrpPreview > parsedSellPreview &&
    parsedMrpPreview > 0
      ? Math.round(((parsedMrpPreview - parsedSellPreview) / parsedMrpPreview) * 100)
      : null

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {isEdit ? 'Edit Product' : 'Add New Product'}
            </h2>
            {isEdit && product ? (
              <p className="text-xs font-mono text-gray-500">
                ID: {product.id} &bull; Source: {product.source}
              </p>
            ) : (
              <p className="text-xs text-gray-500">
                Create a new admin-managed catalog product (auto-generates unique Product ID)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => !savingProduct && onClose()}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200"
            aria-label="Close product form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden File Inputs for Upload & Replace */}
        <input
          ref={addFileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={handleAddImageFiles}
        />
        <input
          ref={replaceFileInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={handleReplaceImageFile}
        />

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
            >
              {error}
            </div>
          )}

          {/* Product Name, Department & Subcategory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="admin-product-title"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Product Name *
              </label>
              <input
                id="admin-product-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Donut Ring Vase Silicone Mould"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="admin-product-department"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Department / Category Group
              </label>
              <select
                id="admin-product-department"
                value={selectedDepartment}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept.slug} value={dept.name}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-product-category"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Category / Subcategory *
              </label>
              <select
                id="admin-product-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                {availableCategories.map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-product-stock"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Stock Quantity *
              </label>
              <input
                id="admin-product-stock"
                type="number"
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="admin-product-moq"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Minimum Order Quantity (MOQ)
              </label>
              <input
                id="admin-product-moq"
                type="number"
                min="1"
                step="1"
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="admin-product-unit"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1"
              >
                Unit / Pack Size {variants.length > 1 ? '(Base / Default Unit)' : '(e.g. 1 Kg, 500 g, 100 ml, 1 pc)'}
              </label>
              <input
                id="admin-product-unit"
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
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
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
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-orange-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pricing Section (MRP vs Selling Price in INR) */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Pricing (INR &mdash; Indian Rupees)
              </h3>
              {discountPctPreview !== null && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {discountPctPreview}% off MRP
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-product-mrp"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  MRP (₹) <span className="text-gray-400">(Maximum Retail Price, optional)</span>
                </label>
                <input
                  id="admin-product-mrp"
                  type="number"
                  min="1"
                  step="1"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-product-selling-price"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Selling Price (₹) * <span className="text-gray-400">(Charged at checkout)</span>
                </label>
                <input
                  id="admin-product-selling-price"
                  type="number"
                  min="1"
                  step="1"
                  value={sellingPrice}
                  onChange={(e) => {
                    const val = e.target.value
                    setSellingPrice(val)
                    if (variants.length > 0) {
                      const parentIdx = variants.findIndex(
                        (r) => isEdit && product && r.id === product.id
                      )
                      const syncIdx = parentIdx >= 0 ? parentIdx : 0
                      setVariants((prev) =>
                        prev.map((r, i) => (i === syncIdx ? { ...r, price: val } : r))
                      )
                    }
                  }}
                  placeholder="e.g. 550"
                  required
                  className="w-full px-3 py-2 text-sm font-semibold border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>
            <p className="text-[11px] text-gray-500">
              Prices are entered directly in Indian Rupees (₹). Historical orders keep their original price snapshots.
            </p>
          </div>

          {/* Bulk Tier Pricing */}
          <BulkTierEditor
            rows={baseTierRows}
            basePriceINR={!isNaN(parsedSellPreview) && parsedSellPreview > 0 ? parsedSellPreview : 0}
            onChange={setBaseTierRows}
            title={
              variants.length > 1
                ? 'Default / Base Product Bulk Tier Pricing'
                : 'Bulk Tier Pricing (Quantity Discounts)'
            }
          />

          {/* Variants & Per-Variant Pricing */}
          <div className="p-4 rounded-xl bg-orange-50/40 border border-orange-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                  Variants &amp; Pricing (Single Product ID)
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  All variants (e.g. 1 Kg, 5 Kg, 25 Kg) share this product&apos;s image and ID with separate prices and bulk tiers.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddVariantRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-orange-700 text-xs font-semibold hover:bg-orange-50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Variant
              </button>
            </div>

            {variants.length > 0 && (
              <div className="space-y-2">
                {variants.map((row, idx) => {
                  const isPrimaryLinked = Boolean(isEdit && product && row.id === product.id)
                  const parsedVarPrice = parseFloat(row.price)
                  const varBasePrice =
                    !isNaN(parsedVarPrice) && parsedVarPrice > 0 ? parsedVarPrice : 0
                  return (
                    <div
                      key={row.key}
                      className="p-2.5 rounded-lg bg-white border border-gray-200 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                            Size / Unit Label *
                          </label>
                          <input
                            type="text"
                            value={row.size}
                            onChange={(e) => handleUpdateVariantRow(idx, { size: e.target.value })}
                            placeholder="e.g. 1 Kg, 5 Kg, 25 Kg"
                            className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                          />
                          {row.id && !isPrimaryLinked && (
                            <p className="text-[10px] font-mono text-gray-400 truncate mt-0.5" title={`Linked ID: ${row.id}`}>
                              Linked: {row.id}
                            </p>
                          )}
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                            Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={row.price}
                            onChange={(e) => handleUpdateVariantRow(idx, { price: e.target.value })}
                            placeholder="e.g. 266"
                            className="w-full px-2.5 py-1.5 text-xs font-semibold border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-gray-500 mb-0.5">
                            Stock
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={row.stock}
                            onChange={(e) => handleUpdateVariantRow(idx, { stock: e.target.value })}
                            placeholder="Auto"
                            className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1.5 pt-3">
                          <input
                            id={`var-instock-${row.key}`}
                            type="checkbox"
                            checked={row.inStock}
                            onChange={(e) => handleUpdateVariantRow(idx, { inStock: e.target.checked })}
                            className="w-3.5 h-3.5 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                          />
                          <label htmlFor={`var-instock-${row.key}`} className="text-[11px] text-gray-700 cursor-pointer">
                            In Stock
                          </label>
                        </div>
                        <div className="sm:col-span-1 flex justify-end pt-3">
                          <button
                            type="button"
                            onClick={() => handleRemoveVariantRow(idx)}
                            aria-label={`Remove variant ${row.size || idx + 1}`}
                            title="Remove variant"
                            className="p-1.5 rounded-md text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateVariantRow(idx, { showTiers: !row.showTiers })
                          }
                          className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
                        >
                          {row.showTiers ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          Bulk Tiers ({row.tierRows.length})
                        </button>
                        {row.tierRows.length > 0 && (
                          <span className="text-[10px] text-gray-500">
                            {row.tierRows
                              .map((t) => `${t.minQty}+ ₹${t.price || '—'}`)
                              .join(' • ')}
                          </span>
                        )}
                      </div>

                      {row.showTiers && (
                        <BulkTierEditor
                          compact
                          rows={row.tierRows}
                          basePriceINR={varBasePrice}
                          onChange={(nextRows) =>
                            handleUpdateVariantRow(idx, { tierRows: nextRows })
                          }
                          title={`Bulk Tiers for ${row.size || `Variant #${idx + 1}`}`}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Availability & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <label className="text-sm font-medium text-gray-800 cursor-pointer flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIsActive(checked)
                    setStatus(checked ? 'PUBLISHED' : 'REJECTED')
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                />
                <span>Published / Available on Storefront</span>
              </label>
            </div>

            <div>
              <label
                htmlFor="admin-product-status"
                className="block text-xs font-medium text-gray-600 mb-1"
              >
                Publication Status
              </label>
              <select
                id="admin-product-status"
                value={status}
                onChange={(e) => {
                  const val = e.target.value
                  setStatus(val)
                  setIsActive(val === 'PUBLISHED')
                }}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
              >
                <option value="PUBLISHED">Published (Live)</option>
                <option value="REJECTED">Rejected (Hidden)</option>
              </select>
            </div>
          </div>

          {/* Description & Features */}
          <div className="space-y-2.5">
            <label
              htmlFor="admin-product-description"
              className="block text-xs font-semibold uppercase tracking-wider text-gray-600"
            >
              Product Description &amp; Features
            </label>
            <textarea
              id="admin-product-description"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed overview, usage notes, and key features..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddFeatureBullet()
                  }
                }}
                placeholder="Add a key feature bullet (e.g. Flexible mould for easy demoulding)"
                className="flex-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={handleAddFeatureBullet}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-800 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add Feature
              </button>
            </div>
          </div>

          {/* Optional Specifications / Dimensions */}
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSpecs((prev) => !prev)}
              className="w-full px-4 py-3 bg-gray-50 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-gray-700 hover:bg-gray-100"
            >
              <span>Optional Dimensions &amp; Shipping Specs</span>
              {showSpecs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showSpecs && (
              <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white">
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">Length (cm)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">Breadth (cm)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={breadthCm}
                    onChange={(e) => setBreadthCm(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">Height (cm)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Image Management */}
          <div className="space-y-3 p-4 rounded-xl border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-orange-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Product Images ({images.length})
                </h3>
              </div>
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => addFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-black disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingImage ? 'Uploading...' : 'Upload Image(s)'}
              </button>
            </div>

            {previewPendingUrl && (
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewPendingUrl} alt="Uploading preview" className="w-10 h-10 object-cover rounded" />
                <span>Uploading image preview to CDN...</span>
              </div>
            )}

            {images.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                No images added. Upload an image from your computer or paste an image URL below.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className={`rounded-lg border p-2 bg-gray-50 flex flex-col gap-2 ${
                      idx === 0 ? 'border-orange-500 ring-1 ring-orange-500' : 'border-gray-200'
                    }`}
                  >
                    <div className="aspect-square w-full bg-white rounded overflow-hidden border border-gray-100 relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imgUrl} alt={`Product preview ${idx + 1}`} className="w-full h-full object-contain" />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-bold">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      {idx !== 0 ? (
                        <button
                          type="button"
                          onClick={() => makePrimaryImage(idx)}
                          className="inline-flex items-center gap-1 text-orange-700 hover:underline font-medium"
                          title="Set as primary image"
                        >
                          <Star className="w-3 h-3" /> Primary
                        </button>
                      ) : (
                        <span className="text-gray-400">Main photo</span>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={() => {
                            setReplaceTargetIdx(idx)
                            replaceFileInputRef.current?.click()
                          }}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="text-red-600 hover:text-red-800"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Or paste image URL (https://... or /images/products/...)"
                className="flex-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-800 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add URL
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={savingProduct}
              className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProduct || uploadingImage}
              className="px-5 py-2 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 disabled:opacity-50 transition-colors"
            >
              {savingProduct
                ? isEdit
                  ? 'Saving Changes...'
                  : 'Creating Product...'
                : isEdit
                ? 'Save Product Changes'
                : 'Create Product'}
            </button>
            {isEdit && product && onRequestDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(product)}
                disabled={savingProduct || uploadingImage}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Product
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
