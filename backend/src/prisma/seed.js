import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const adminPass = await bcrypt.hash('admin1234', 10)
  const room = await prisma.room.upsert({
    where: { code: 'ROOM001' },
    update: {},
    create: { code: 'ROOM001', name: 'ຫ້ອງ 2/1', adminPass }
  })
  console.log('✅ Room created:', room.code)
}

main().catch(console.error).finally(() => prisma.$disconnect())
