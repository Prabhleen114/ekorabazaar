import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { AddressSchema, CreateOrderSchema } from '@/lib/validation'

describe('Checkout email schema & UI hierarchy safeguards', () => {
  it('accepts valid, empty, and omitted email in AddressSchema and normalizes lowercase', () => {
    const withEmail = AddressSchema.parse({
      name: 'Aarav Sharma',
      email: '  Aarav@Example.COM  ',
      phone: '9876543210',
      line1: 'Shop 14, Market Road',
      city: 'New Delhi',
      state: 'Delhi',
      pincode: '110001',
    })
    expect(withEmail.email).toBe('aarav@example.com')

    const withEmpty = AddressSchema.parse({
      name: 'Aarav Sharma',
      email: '',
      phone: '9876543210',
      line1: 'Shop 14',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
    })
    expect(withEmpty.email).toBeUndefined()

    const invalidResult = AddressSchema.safeParse({
      name: 'Aarav Sharma',
      email: 'bad-email',
      phone: '9876543210',
      line1: 'Shop 14',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
    })
    expect(invalidResult.success).toBe(false)
  })

  it('accepts optional customerEmail in CreateOrderSchema and rejects invalid email strings', () => {
    const valid = CreateOrderSchema.safeParse({
      items: [{ productId: '101', quantity: 2 }],
      customerEmail: 'studio@ekorabazaar.in',
      addressId: 'addr-1',
    })
    expect(valid.success).toBe(true)

    const withoutEmail = CreateOrderSchema.safeParse({
      items: [{ productId: '101', quantity: 1 }],
      addressId: 'addr-1',
    })
    expect(withoutEmail.success).toBe(true)

    const invalid = CreateOrderSchema.safeParse({
      items: [{ productId: '101', quantity: 1 }],
      customerEmail: 'invalid-email',
      addressId: 'addr-1',
    })
    expect(invalid.success).toBe(false)
  })

  it('ensures checkout page preserves clear 3-step hierarchy, email autofill, and accessible live errors', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'app', 'checkout', 'page.tsx'), 'utf8')
    expect(src).toContain('<main id="main-content"')
    expect(src).toContain('aria-live="polite"')
    expect(src).toContain('type="email"')
    expect(src).toContain('autoComplete="email"')
    expect(src).toContain('Contact Information')
    expect(src).toContain('Delivery Address')
    expect(src).toContain('Business GST Invoice')
    expect(src).not.toContain('max-w-lg')
  })
})
