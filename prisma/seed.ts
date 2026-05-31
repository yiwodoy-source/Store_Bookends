/**
 * Prisma seed script — run via `npx prisma db seed`
 * Uses the same hashPassword function as the application.
 */
const { PrismaClient } = require('@prisma/client')
const { pbkdf2Sync, randomBytes } = require('crypto')

const prisma = new PrismaClient()

function hashPassword(password: string): string {
  const salt = randomBytes(32).toString('hex')
  const hash = pbkdf2Sync(password, salt, 100_000, 64, 'sha512').toString('hex')
  return `pbkdf2:${salt}:${hash}`
}

const USERS = [
  { empId: 'jbshah',      name: 'JB Shah',        department: 'Admin',         floor: 'SF-B2',          role: 'admin',    password: 'pass123' },
  { empId: 'software',    name: 'Software',        department: 'Software',      floor: 'SF-B2',          role: 'admin',    password: 'pass123' },
  { empId: 'nitintailor', name: 'Nitin Tailor',    department: 'Store Manager', floor: 'SF-B6',          role: 'employee', password: 'pass123' },
]

const ITEMS = [
  { name: 'Blue Gel Pen',       category: 'Stationery',  unit: 'pcs',     stock: 120, minStock: 20 },
  { name: 'A4 Paper Ream',      category: 'Stationery',  unit: 'reams',   stock: 8,   minStock: 10 },
  { name: 'HDMI Cable 2m',      category: 'Electronics', unit: 'pcs',     stock: 6,   minStock: 5  },
  { name: 'USB-C Hub',          category: 'Electronics', unit: 'pcs',     stock: 3,   minStock: 5  },
  { name: 'Hand Sanitizer',     category: 'Hygiene',     unit: 'bottles', stock: 30,  minStock: 10 },
  { name: 'Safety Goggles',     category: 'Safety',      unit: 'pcs',     stock: 18,  minStock: 10 },
  { name: 'Diamond Blade 4"',   category: 'Tools',       unit: 'pcs',     stock: 15,  minStock: 5  },
  { name: 'Polishing Compound', category: 'Consumables', unit: 'tubes',   stock: 22,  minStock: 8  },
]

const FLAGS = [
  { key: 'csvExport',  value: true  },
  { key: 'tooltips',   value: true  },
  { key: 'reporting',  value: true  },
  { key: 'barcode',    value: false },
]

async function main() {
  console.log('Seeding database...')

  for (const u of USERS) {
    const hashed = hashPassword(u.password)
    await prisma.user.upsert({
      where: { empId: u.empId },
      update: { password: hashed },
      create: { ...u, password: hashed, active: true },
    })
  }

  for (const item of ITEMS) {
    const existing = await prisma.item.findFirst({
      where: { name: item.name, category: item.category, deletedAt: null },
    })
    if (!existing) {
      await prisma.item.create({ data: { ...item, reservedQty: 0, version: 1 } })
    }
  }

  for (const flag of FLAGS) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      update: {},
      create: flag,
    })
  }

  const supplierExists = await prisma.supplier.findFirst()
  if (!supplierExists) {
    await prisma.supplier.create({
      data: { name: 'General Supplier', contact: '9999999999', email: 'supplier@example.com', category: 'General', active: true },
    })
  }

  // Seed sample batches for the first two items to demonstrate FIFO + expiry badge
  const firstTwo = await prisma.item.findMany({ take: 2, orderBy: { createdAt: 'asc' } })
  for (const item of firstTwo) {
    const existingBatch = await prisma.batch.findFirst({ where: { itemId: item.id } })
    if (!existingBatch) {
      await prisma.batch.createMany({
        data: [
          {
            itemId: item.id,
            receiptDate: new Date('2026-01-15'),
            expiryDate: new Date('2026-06-20'), // Expires within 30 days — shows orange badge
            qtyReceived: Math.floor(item.stock * 0.6),
            qtyRemaining: Math.floor(item.stock * 0.6),
          },
          {
            itemId: item.id,
            receiptDate: new Date('2026-03-01'),
            expiryDate: new Date('2027-03-01'),
            qtyReceived: Math.floor(item.stock * 0.4),
            qtyRemaining: Math.floor(item.stock * 0.4),
          },
        ],
      })
    }
  }

  console.log('Seeding complete.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
