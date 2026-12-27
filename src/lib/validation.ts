import { z } from 'zod'
import { isIndiaCountry, splitPhoneCountryCode } from '@/lib/checkout-countries'

// --- Cart ---
export const AddToCartSchema = z.object({
  productId: z.union([z.string(), z.number()]).transform(val => String(val)),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(500, 'Maximum 500 units per item'),
  variantLabel: z.string().trim().max(120).optional().nullable(),
})

export const UpdateCartItemSchema = z.object({
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(500, 'Maximum 500 units per item'),
})

const optionalEmailField = z
  .union([
    z.string().trim().email('Please enter a valid email address').max(254),
    z.literal(''),
  ])
  .optional()
  .nullable()

// --- Address ---
export const AddressSchema = z.object({
  name: z.string().optional(),
  fullName: z.string().optional(),
  email: optionalEmailField,
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(20, 'Phone number is too long'),
  line1: z.string().optional(),
  addressLine1: z.string().optional(),
  line2: z.string().optional().nullable(),
  addressLine2: z.string().optional().nullable(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State or region is required').max(100),
  pincode: z.string().trim().min(3, 'Postal / PIN code is required').max(12, 'Postal / PIN code is too long'),
  country: z.string().trim().min(1).max(80).optional().default('India'),
  isDefault: z.boolean().optional(),
  id: z.string().optional(),
}).superRefine((val, ctx) => {
  const trimmedPhone = val.phone.trim();
  const localDigits = trimmedPhone.startsWith('+')
    ? splitPhoneCountryCode(trimmedPhone).localNumber
    : trimmedPhone.replace(/\D/g, '');

  if (localDigits.length > 10) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['phone'],
      message: 'Phone number cannot exceed 10 digits',
    });
  }

  if (isIndiaCountry(val.country)) {
    if (!/^\d{6}$/.test(val.pincode.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pincode'],
        message: 'PIN code must be exactly 6 digits',
      });
    }
    if (localDigits.length !== 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'Enter a valid 10-digit Indian mobile number',
      });
    }
  } else {
    if (!/^[A-Za-z0-9\s-]{3,12}$/.test(val.pincode.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pincode'],
        message: 'Enter a valid postal or ZIP code (3–12 characters)',
      });
    }
    if (localDigits.length < 7 || localDigits.length > 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'Enter a valid phone number (7–10 digits)',
      });
    }
  }
}).transform(val => ({
  ...val,
  name: val.name || val.fullName || 'Customer',
  fullName: val.fullName || val.name || 'Customer',
  email: val.email && val.email.trim() ? val.email.trim().toLowerCase() : undefined,
  line1: val.line1 || val.addressLine1 || '',
  addressLine1: val.addressLine1 || val.line1 || '',
  line2: val.line2 || val.addressLine2 || '',
  addressLine2: val.addressLine2 || val.line2 || '',
  country: val.country?.trim() || 'India',
}))

export const InternationalQuoteSchema = z.object({
  sessionKey: z.string().trim().max(128).optional().nullable(),
  customerEmail: z.string().trim().email('Please enter a valid email address').max(254),
  customerPhone: z.string().trim().min(7, 'Please enter a valid phone number').max(24),
  address: AddressSchema,
  items: z.array(z.object({
    productId: z.union([z.string(), z.number()]).transform(val => String(val)),
    title: z.string().max(200).optional(),
    price: z.number().min(0).optional(),
    quantity: z.number().int().min(1).max(500),
    variantLabel: z.string().trim().max(120).optional().nullable(),
  })).min(1, 'At least one item required').max(50),
  totalINR: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
})

// --- Checkout ---
export const CreateOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.union([z.string(), z.number()]).transform(val => String(val)),
    quantity: z.number().int().min(1).max(500),
    variantLabel: z.string().trim().max(120).optional().nullable(),
  })).min(1, 'At least one item required').max(50, 'Maximum 50 items per order'),
  addressId: z.string().optional().nullable(),
  guestAddress: AddressSchema.optional().nullable(),
  customerEmail: optionalEmailField,
  gstin: z.string().optional().nullable(),
  businessName: z.string().optional().nullable(),
  couponCode: z.string().trim().max(50).optional().nullable(),
  pointsRequested: z.number().int().min(0).max(100000).optional().default(0),
  checkoutSessionKey: z.string().trim().max(128).optional().nullable(),
  shippingMethod: z.enum(['STANDARD', 'EXPRESS', 'INTERNATIONAL']).optional().default('STANDARD'),
  recAttributedProductIds: z.array(z.string().trim().max(128)).max(50).optional(),
})

// --- Coupons ---
export const ValidateCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required').max(50),
  subtotal: z.number().min(0, 'Subtotal must be positive').optional(),
  subtotalPaise: z.number().int().min(0).optional(),
})

export const CreateCouponSchema = z.object({
  code: z.string().min(2, 'Code must be at least 2 characters').max(30, 'Code max 30 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Code can only contain letters, numbers, hyphens, and underscores'),
  description: z.string().max(255).optional().nullable(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']),
  discountValue: z.number().positive('Discount value must be greater than 0'),
  minOrderAmount: z.number().min(0).default(0), // In Rupees
  maxDiscountAmount: z.number().min(0).optional().nullable(), // In Rupees (for percentage)
  startDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  maxUsageLimit: z.number().int().min(1).optional().nullable(),
  perCustomerLimit: z.number().int().min(1).default(1),
  status: z.enum(['ACTIVE', 'PAUSED']).default('ACTIVE'),
})

export const UpdateCouponSchema = z.object({
  description: z.string().max(255).optional().nullable(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional(),
  discountValue: z.number().positive().optional(),
  minOrderAmount: z.number().min(0).optional(),
  maxDiscountAmount: z.number().min(0).optional().nullable(),
  startDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  maxUsageLimit: z.number().int().min(1).optional().nullable(),
  perCustomerLimit: z.number().int().min(1).optional(),
  status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']).optional(),
})

export const ConfirmPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1, 'Missing Razorpay order ID'),
  razorpayPaymentId: z.string().min(1, 'Missing Razorpay payment ID'),
  razorpaySignature: z.string().min(1, 'Missing Razorpay signature'),
})

// --- Auth ---
export const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
})

export const SignupSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
})


// --- Seller Products ---
export const SellerProductSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200),
  category: z.string().min(1, 'Category is required'),
  price: z.number().int().min(1, 'Price must be at least 1 paise'),
  customerPrice: z.number().int().min(1).optional().nullable(),
  stock: z.number().int().min(0, 'Stock cannot be negative'),
  description: z.string().max(5000).optional().nullable(),
  imageUrl: z.string().url('Invalid image URL').optional().nullable(),
  wholesaleTiers: z.array(z.object({
    minQty: z.number().int().min(1),
    maxQty: z.number().int().nullable().optional(),
    price: z.number().int().min(1),
  })).optional().nullable(),
})

// --- Admin Order Shipments ---
export const SHIPMENT_STATUS_VALUES = [
  'CREATED',
  'AWB_ASSIGNED',
  'PICKUP_SCHEDULED',
  'SHIPPED',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
  'EXCEPTION',
] as const

export const OrderShipmentCreateSchema = z.object({
  courierName: z.string().trim().min(1, 'Courier partner name is required').max(100),
  awbCode: z.string().trim().min(1, 'AWB / tracking number is required').max(100),
  trackingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine((val) => !val || /^https?:\/\//i.test(val), 'Tracking URL must start with http:// or https://'),
  status: z.enum(SHIPMENT_STATUS_VALUES).default('SHIPPED'),
  updateOrderStatus: z.boolean().optional(),
})

export const OrderShipmentUpdateSchema = z.object({
  courierName: z.string().trim().min(1, 'Courier partner name is required').max(100).optional(),
  awbCode: z.string().trim().min(1, 'AWB / tracking number is required').max(100).optional(),
  trackingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine((val) => !val || /^https?:\/\//i.test(val), 'Tracking URL must start with http:// or https://'),
  status: z.enum(SHIPMENT_STATUS_VALUES).optional(),
})

// --- Admin Private Order Notes ---
export const OrderAdminNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content is required').max(5000, 'Note cannot exceed 5000 characters'),
})

// --- Admin Leads ---
export const UpdateLeadSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'CONVERTED', 'LOST']).optional(),
  reason: z.string().trim().max(1000).optional().nullable(),
})

// --- Admin Product Management ---
const isValidImageRef = (val: string) =>
  val.startsWith('/') || /^https?:\/\//i.test(val)

const optionalDimensionField = z
  .number()
  .finite()
  .positive('Dimension/weight must be greater than 0')
  .max(100000)
  .optional()
  .nullable()

export const AdminWholesaleTierSchema = z.object({
  minQty: z.number().int().min(1, 'Min quantity must be at least 1').max(100000),
  maxQty: z.number().int().min(1).max(100000).optional().nullable(),
  price: z.number().finite().positive('Tier price must be greater than ₹0'),
  discountPct: z.number().finite().min(0).max(99.9).optional(),
})

export const AdminProductVariantSchema = z.object({
  id: z.string().trim().min(1).max(128).optional(),
  size: z.string().trim().min(1, 'Variant size/label is required').max(120),
  price: z.number().finite().positive('Variant price must be greater than ₹0'),
  stock: z.number().int().min(0, 'Variant stock cannot be negative').optional(),
  inStock: z.boolean().optional(),
  weightKg: optionalDimensionField,
  tiers: z.array(AdminWholesaleTierSchema).max(20).optional(),
})

const AdminProductBaseSchema = z.object({
  title: z.string().trim().min(1, 'Product name is required').max(300),
  description: z.string().max(10000).optional().nullable(),
  category: z.string().trim().min(1, 'Category is required').max(150),
  sellingPrice: z.number().finite().positive('Selling price must be greater than ₹0'),
  mrp: z.number().finite().positive('MRP must be greater than ₹0').optional().nullable(),
  stock: z.number().int().min(0, 'Stock cannot be negative').optional(),
  moq: z.number().int().min(1, 'MOQ must be at least 1').max(10000).optional(),
  unit: z.string().trim().max(120).optional().nullable(),
  wholesaleTiers: z.array(AdminWholesaleTierSchema).max(20).optional(),
  lengthCm: optionalDimensionField,
  breadthCm: optionalDimensionField,
  heightCm: optionalDimensionField,
  weightKg: optionalDimensionField,
  isActive: z.boolean().optional(),
  status: z.enum(['PUBLISHED', 'REJECTED']).optional(),
  variants: z.array(AdminProductVariantSchema).max(50).optional(),
  imageUrl: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .refine((val) => !val || isValidImageRef(val), 'Invalid image URL'),
  images: z
    .array(
      z.string().trim().min(1).max(1000).refine(isValidImageRef, 'Invalid image URL in gallery')
    )
    .max(15)
    .optional(),
})

const mrpNotBelowSellingPrice = (data: { mrp?: number | null; sellingPrice: number }) =>
  data.mrp === undefined || data.mrp === null || data.mrp >= data.sellingPrice

const mrpRefinementOptions = {
  message: 'MRP must be greater than or equal to Selling Price',
  path: ['mrp'],
}

export const AdminProductUpdateSchema = AdminProductBaseSchema.refine(
  mrpNotBelowSellingPrice,
  mrpRefinementOptions
)

export const AdminProductPricingUnitUpdateSchema = z
  .object({
    sellingPrice: z.number().finite().positive('Selling price must be greater than ₹0').optional(),
    mrp: z.number().finite().positive('MRP must be greater than ₹0').optional().nullable(),
    moq: z.number().int().min(1, 'MOQ must be at least 1').max(10000).optional(),
    unit: z.string().trim().max(120).optional().nullable(),
    wholesaleTiers: z.array(AdminWholesaleTierSchema).max(20).optional(),
    variants: z.array(AdminProductVariantSchema).max(50).optional(),
  })
  .refine(
    (data) =>
      data.mrp === undefined ||
      data.mrp === null ||
      data.sellingPrice === undefined ||
      data.mrp >= data.sellingPrice,
    mrpRefinementOptions
  )

export const AdminProductCreateSchema = AdminProductBaseSchema.extend({
  stock: z.number().int().min(0, 'Stock cannot be negative').default(0),
  moq: z.number().int().min(1, 'MOQ must be at least 1').max(10000).default(1),
  status: z.enum(['PUBLISHED', 'REJECTED']).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
}).refine(mrpNotBelowSellingPrice, mrpRefinementOptions)

// --- Product Reviews ---
export const CreateReviewSchema = z.object({
  rating: z.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  title: z
    .string()
    .trim()
    .max(120, 'Review title cannot exceed 120 characters')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  comment: z
    .string()
    .trim()
    .min(5, 'Please write at least 5 characters for your review')
    .max(2000, 'Review cannot exceed 2000 characters'),
  reviewerName: z
    .string()
    .trim()
    .max(80, 'Name cannot exceed 80 characters')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  reviewerEmail: z
    .string()
    .trim()
    .max(254)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address'),
  reviewToken: z
    .string()
    .trim()
    .max(128)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  website: z.string().optional().nullable(), // Honeypot anti-spam field
})

export const AdminModerateReviewSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  moderationNote: z
    .string()
    .trim()
    .max(1000, 'Moderation note cannot exceed 1000 characters')
    .optional()
    .nullable(),
})

export const AdminCreateReviewTokenSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
  orderItemId: z.string().trim().min(1, 'Order item ID is required'),
})

// --- Generic Helper: safe parse and return error response ---
export function validateBody<T>(schema: z.ZodSchema<T>, data: unknown): 
  { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(data)
  if (!result.success) {
    const firstError = result.error.issues[0]
    const field = firstError?.path && firstError.path.length > 0 ? `${firstError.path.join('.')}: ` : ''
    return { success: false, error: `${field}${firstError?.message || 'Validation error'}` }
  }
  return { success: true, data: result.data }
}
