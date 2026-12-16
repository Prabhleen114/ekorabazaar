'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import {
  Package,
  Search,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FolderTree,
  Plus,
  ExternalLink,
  Layers,
} from 'lucide-react'
import ProductFormModal, { AdminProductItem, CategoryOption } from './ProductFormModal'
import QuickPricingUnitModal from './QuickPricingUnitModal'

function formatINR(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return '—'
  return (
    '₹' +
    val.toLocaleString('en-IN', {
      minimumFractionDigits: val % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })
  )
}

export default function AdminProductManagementPage() {
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [totalAllProducts, setTotalAllProducts] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [categorySearch, setCategorySearch] = useState('')

  const [products, setProducts] = useState<AdminProductItem[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [lastSavedProduct, setLastSavedProduct] = useState<AdminProductItem | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [sourceFilter, setSourceFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalMatched, setTotalMatched] = useState(0)

  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; product: null }
    | { open: true; mode: 'edit'; product: AdminProductItem }
  >({ open: false })
  const [quickPricingProduct, setQuickPricingProduct] = useState<AdminProductItem | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<AdminProductItem | null>(null)
  const [deletingProduct, setDeletingProduct] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null)

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true)
    try {
      const res = await fetch('/api/admin/product-management/categories', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load categories')
      const data = await res.json()
      setCategories(data.categories || [])
      setTotalAllProducts(data.totalProducts || 0)
    } catch (err: unknown) {
      console.error(err)
    } finally {
      setLoadingCategories(false)
    }
  }, [])

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true)
    setErrorMsg('')
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '24',
        status: statusFilter,
        source: sourceFilter,
      })
      if (selectedCategory !== 'ALL') params.set('category', selectedCategory)
      if (searchQuery.trim()) params.set('q', searchQuery.trim())

      const res = await fetch('/api/admin/product-management/products?' + params.toString(), {
        cache: 'no-store',
      })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error('Admin session expired. Please log in again.')
        }
        throw new Error('Failed to fetch products')
      }
      const data = await res.json()
      setProducts(data.products || [])
      setTotalPages(data.pagination?.totalPages || 1)
      setTotalMatched(data.pagination?.total || 0)
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load products')
    } finally {
      setLoadingProducts(false)
    }
  }, [page, selectedCategory, statusFilter, sourceFilter, searchQuery])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCategories()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchCategories])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProducts()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchProducts])

  const openCreateModal = () => {
    setModalState({ open: true, mode: 'create', product: null })
  }

  const openEditModal = (product: AdminProductItem) => {
    setModalState({ open: true, mode: 'edit', product })
  }

  const openDeleteDialog = (product: AdminProductItem) => {
    setDeleteError('')
    setDeleteTarget(product)
    deleteDialogRef.current?.showModal()
  }

  const closeDeleteDialog = () => {
    if (deletingProduct) return
    deleteDialogRef.current?.close()
    setDeleteTarget(null)
    setDeleteError('')
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingProduct) return
    setDeletingProduct(true)
    setDeleteError('')
    try {
      const res = await fetch(
        `/api/admin/product-management/products/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete product')
      }

      const deletedId = deleteTarget.id
      const deletedTitle = deleteTarget.title
      deleteDialogRef.current?.close()
      setDeleteTarget(null)
      setModalState((prev) =>
        prev.open && prev.mode === 'edit' && prev.product.id === deletedId
          ? { open: false }
          : prev
      )
      setLastSavedProduct(null)
      setSuccessMsg(data.message || `Deleted "${deletedTitle}".`)
      void fetchProducts()
      void fetchCategories()
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete product')
    } finally {
      setDeletingProduct(false)
    }
  }

  const handleProductSaved = (saved: AdminProductItem, savedMode: 'create' | 'edit') => {
    setModalState({ open: false })
    setLastSavedProduct(saved)
    setSuccessMsg(
      savedMode === 'create'
        ? `Created "${saved.title}" (${saved.status}).`
        : `Saved changes to "${saved.title}". Storefront prices & details updated.`
    )
    if (savedMode === 'create') {
      setPage(1)
    }
    void fetchProducts()
    void fetchCategories()
  }

  const filteredCategories = categories.filter((c) =>
    !categorySearch.trim() ? true : c.name.toLowerCase().includes(categorySearch.trim().toLowerCase())
  )

  return (
    <div className="p-4 sm:p-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Package className="w-7 h-7 text-orange-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Product Management</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Add new products, browse categories, edit MRP &amp; selling prices (INR), descriptions, availability, and images
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add New Product
          </button>
          <button
            type="button"
            onClick={() => {
              void fetchCategories()
              void fetchProducts()
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-black transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {successMsg}
            </span>
            {lastSavedProduct?.status === 'PUBLISHED' && lastSavedProduct?.isActive && (
              <Link
                href={`/products/${lastSavedProduct.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 underline hover:text-emerald-700"
              >
                View on Storefront <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSuccessMsg('')
              setLastSavedProduct(null)
            }}
            className="text-emerald-700 hover:text-emerald-950"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Browser Sidebar */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden sticky top-4">
            <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-orange-600" />
              <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider">Categories</h2>
            </div>
            <div className="p-3 border-b border-gray-100">
              <input
                type="text"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="Filter categories..."
                className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div className="max-h-[420px] lg:max-h-[600px] overflow-y-auto divide-y divide-gray-50">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL')
                  setPage(1)
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between transition-colors ${
                  selectedCategory === 'ALL'
                    ? 'bg-gray-900 text-white font-semibold'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span>All Categories</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    selectedCategory === 'ALL' ? 'bg-white text-gray-900' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {totalAllProducts}
                </span>
              </button>

              {loadingCategories ? (
                <div className="p-4 text-xs text-gray-400">Loading categories...</div>
              ) : (
                filteredCategories.map((cat) => {
                  const isActive = selectedCategory === cat.name
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.name)
                        setPage(1)
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors ${
                        isActive
                          ? 'bg-orange-50 text-orange-900 font-semibold border-l-4 border-orange-600'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                          isActive ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Main Products Panel */}
        <div className="lg:col-span-9 space-y-4">
          {/* Search & Filters Bar */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setPage(1)
                setSearchQuery(searchInput)
              }}
              className="flex items-center gap-2 flex-1"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search product name, ID, or keyword..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-gray-900 text-white text-xs font-semibold rounded-lg hover:bg-black"
              >
                Search
              </button>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('')
                    setSearchQuery('')
                    setPage(1)
                  }}
                  className="px-2.5 py-2 text-xs text-gray-500 hover:text-gray-800"
                >
                  Clear
                </button>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="Filter by availability status"
                className="px-3 py-2 text-xs font-medium border border-gray-200 rounded-lg bg-white text-gray-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="PUBLISHED">Published</option>
                <option value="REJECTED">Rejected</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="Filter by source"
                className="px-3 py-2 text-xs font-medium border border-gray-200 rounded-lg bg-white text-gray-700"
              >
                <option value="ALL">All Sources</option>
                <option value="EKORA_OFFICIAL">Ekora Official</option>
                <option value="CATALOG">Catalog</option>
                <option value="SELLER">Seller</option>
                <option value="ADMIN">Admin</option>
                <option value="SCRAPER">Scraper</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-500 px-1">
            <span>
              Category: <strong className="text-gray-800">{selectedCategory === 'ALL' ? 'All Categories' : selectedCategory}</strong>
            </span>
            <span>{totalMatched} product{totalMatched === 1 ? '' : 's'} found</span>
          </div>

          {/* Product Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    <th className="p-4">Product</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">MRP</th>
                    <th className="p-4">Selling Price</th>
                    <th className="p-4">Stock &amp; Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadingProducts ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500 text-sm">
                        Loading products...
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500 text-sm">
                        No products match the selected category and filters.
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => (
                      <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden shrink-0 flex items-center justify-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={product.imageUrl || '/og-image.jpg'}
                                alt={product.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-gray-900 line-clamp-1 max-w-xs" title={product.title}>
                                {product.title}
                              </div>
                              <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                                ID: {product.id} &bull; {product.source}
                              </div>
                              {product.variants && product.variants.length > 1 ? (
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  {product.variants.map((v, vIdx) => (
                                    <button
                                      key={v.id || `${product.id}-v-${vIdx}`}
                                      type="button"
                                      onClick={() => setQuickPricingProduct(product)}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200/80 text-[10px] font-semibold text-orange-800 hover:bg-orange-100"
                                      title={`${v.size}: ${formatINR(v.priceINR)} — click to edit unit & bulk tiers`}
                                    >
                                      {v.size}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setQuickPricingProduct(product)}
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold transition-colors ${
                                      product.unit
                                        ? 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100'
                                        : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                                    }`}
                                    title="Click to change unit / pack size"
                                  >
                                    {product.unit ? `Unit: ${product.unit}` : 'Set unit'}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-xs text-gray-700">{product.category}</td>
                        <td className="p-4 text-sm text-gray-500 whitespace-nowrap">
                          {product.mrpINR !== null ? (
                            <span className="line-through">{formatINR(product.mrpINR)}</span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="p-4 text-sm font-bold text-gray-900 whitespace-nowrap">
                          {(() => {
                            const varPrices = (product.variants || [])
                              .map((v) => v.priceINR)
                              .filter((n) => n > 0)
                            if (varPrices.length > 1) {
                              const minP = Math.min(...varPrices)
                              const maxP = Math.max(...varPrices)
                              if (minP !== maxP) {
                                return (
                                  <div className="flex flex-col">
                                    <span>
                                      {formatINR(minP)} – {formatINR(maxP)}
                                    </span>
                                    <span className="text-[10px] font-medium text-gray-400">
                                      {varPrices.length} variants
                                    </span>
                                  </div>
                                )
                              }
                            }
                            const discountTiers = (product.wholesaleTiers || []).filter(
                              (t) => t.discountPct > 0 || t.minQty > 1
                            )
                            return (
                              <div className="flex flex-col">
                                <span>
                                  {product.sellingPriceINR > 0
                                    ? formatINR(product.sellingPriceINR)
                                    : 'Quote / ₹0'}
                                </span>
                                {discountTiers.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setQuickPricingProduct(product)}
                                    className="text-left text-[10px] font-medium text-indigo-700 hover:underline mt-0.5"
                                    title="Click to modify bulk tier pricing"
                                  >
                                    {discountTiers
                                      .slice(0, 2)
                                      .map((t) => `${t.minQty}+ ${formatINR(t.price)}`)
                                      .join(', ')}
                                    {discountTiers.length > 2 ? '…' : ''}
                                  </button>
                                )}
                              </div>
                            )
                          })()}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span
                              title={
                                product.status !== 'PUBLISHED' && product.status !== 'REJECTED'
                                  ? 'Legacy status — click Edit & Save to publish'
                                  : undefined
                              }
                              className={`inline-flex w-fit items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                product.status === 'PUBLISHED' && product.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : product.status === 'REJECTED'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {product.status === 'PUBLISHED' && product.isActive
                                ? 'Published'
                                : product.status === 'REJECTED'
                                ? 'Rejected'
                                : 'Unpublished'}
                            </span>
                            <span className="text-[11px] text-gray-500">
                              Stock: <strong className={product.stock <= 0 ? 'text-red-600' : 'text-gray-800'}>{product.stock}</strong>
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setQuickPricingProduct(product)}
                              title="Modify bulk tier pricing and unit"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              Tiers &amp; Unit
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteDialog(product)}
                              aria-label={`Delete ${product.title}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 hover:border-red-300 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="px-4 py-2 border border-gray-200 rounded-lg bg-white disabled:opacity-50 text-sm font-medium"
              >
                Previous
              </button>
              <span className="px-3 text-sm text-gray-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage(page + 1)}
                className="px-4 py-2 border border-gray-200 rounded-lg bg-white disabled:opacity-50 text-sm font-medium"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalState.open && (
        <ProductFormModal
          key={modalState.mode === 'edit' ? `edit-${modalState.product.id}` : 'create-new'}
          mode={modalState.mode}
          product={modalState.product}
          categories={categories}
          defaultCategory={selectedCategory}
          onClose={() => setModalState({ open: false })}
          onSaved={handleProductSaved}
          onRequestDelete={openDeleteDialog}
        />
      )}

      {/* Quick Bulk Tier Pricing & Unit Modal */}
      {quickPricingProduct && (
        <QuickPricingUnitModal
          key={`quick-${quickPricingProduct.id}`}
          product={quickPricingProduct}
          onClose={() => setQuickPricingProduct(null)}
          onSaved={(updated) => {
            setQuickPricingProduct(null)
            handleProductSaved(updated, 'edit')
          }}
        />
      )}

      {/* Delete Product Confirmation Dialog */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-product-dialog-title"
        onCancel={(e) => {
          if (deletingProduct) {
            e.preventDefault()
            return
          }
          setDeleteTarget(null)
          setDeleteError('')
        }}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 shadow-2xl border border-gray-100 backdrop:bg-black/60 backdrop:backdrop-blur-xs"
      >
        <div className="p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1
                id="delete-product-dialog-title"
                className="text-base font-bold text-gray-900"
              >
                Delete product?
              </h1>
              {deleteTarget && (
                <p className="mt-1.5 text-sm text-gray-600">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-gray-900">&ldquo;{deleteTarget.title}&rdquo;</span>?{' '}
                  <span>This will permanently remove it from the database and storefront.</span>
                </p>
              )}
              {deleteTarget && (
                <p className="mt-1 text-[11px] font-mono text-gray-400 truncate">
                  ID: {deleteTarget.id} &bull; {deleteTarget.source}
                </p>
              )}
            </div>
          </div>

          {deleteError && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              disabled={deletingProduct}
              onClick={closeDeleteDialog}
              className="px-4 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingProduct}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              {deletingProduct ? 'Deleting...' : 'Delete Product'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  )
}
