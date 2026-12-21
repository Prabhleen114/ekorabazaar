import { PrismaClient, Role, SellerAccountStatus, SellerApplicationStatus } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'
import bcrypt from 'bcrypt'
import fs from 'fs'
import path from 'path'
import 'dotenv/config'

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DIRECT_URL or DATABASE_URL environment variable is required to run seed.')
}
const pool = new pg.Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('Starting seed...')

  const adminEmail = process.env.ADMIN_SEED_EMAIL
  const adminPassword = process.env.ADMIN_SEED_PASSWORD
  if (!adminEmail || !adminPassword) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD environment variables are required to seed admin credentials.')
  }
  const adminHash = await bcrypt.hash(adminPassword, 12)

  // Bootstrap default admin user without storing plaintext or weak defaults
  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase().trim() },
    update: {},
    create: {
      email: adminEmail.toLowerCase().trim(),
      role: Role.ADMIN,
      passwordHash: adminHash,
    },
  })

  // Also create official seller user only if explicit separate password configured
  const sellerEmail = (process.env.DUMMY_SELLER_EMAIL || 'official@ekorabazaar.local').toLowerCase().trim()
  const sellerPassword = process.env.DUMMY_SELLER_PASSWORD
  if (!sellerPassword) {
    throw new Error('DUMMY_SELLER_PASSWORD environment variable is required (must not reuse ADMIN_SEED_PASSWORD).')
  }
  const sellerHash = await bcrypt.hash(sellerPassword, 12)

  const sellerUser = await prisma.user.upsert({
    where: { email: sellerEmail },
    update: {},
    create: {
      email: sellerEmail,
      role: Role.SELLER,
      passwordHash: sellerHash,
    }
  })

  const dummySeller = await prisma.seller.upsert({
    where: { userId: sellerUser.id },
    update: {},
    create: {
      id: 'EKO-SELL-000001',
      userId: sellerUser.id,
      brandName: 'Ekora Official',
      accountStatus: SellerAccountStatus.ACTIVE,
      applicationStatus: SellerApplicationStatus.APPROVED,
    },
  })

  // Read mock products from existing JSON (only when database has no seeded products yet)
  const existingCount = await prisma.product.count()
  const mockProductsPath = path.join(process.cwd(), 'src', 'lib', 'data', 'products.json')

  if (existingCount === 0 && fs.existsSync(mockProductsPath)) {
    const productsData = JSON.parse(fs.readFileSync(mockProductsPath, 'utf8'))

    console.log(`Found ${productsData.length} catalog products. Seeding into empty DB...`)
    let count = 0

    for (const p of productsData) {
      const rawPrice = typeof p.price === 'string' ? parseFloat(p.price.replace(/[^0-9.]/g, '')) : (p.price || 499)
      const minorPrice = Math.round(rawPrice * 100)
      const title = p.title || p.name || 'Untitled Product'

      await prisma.product.upsert({
        where: { id: String(p.id) },
        update: {},
        create: {
          id: String(p.id),
          title,
          description: p.description || '',
          price: minorPrice,
          customerPrice: minorPrice,
          stock: p.stock || 10,
          status: 'PUBLISHED',
          isActive: true,
          sellerId: dummySeller.id,
          source: 'EKORA_OFFICIAL',
          imageUrl: p.image || p.imageUrl || null,
        }
      })
      count++
    }

    console.log(`Successfully seeded ${count} products.`)
  } else {
    console.log(`Skipped JSON product seeding (existing DB products: ${existingCount}).`)
  }

  console.log('Seed completed.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pool.end()
  })
