const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function main() {
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: { name: 'ผู้ดูแลระบบ', role: 'ADMIN', active: true },
    create: {
      username: 'admin',
      passwordHash: hashPassword('admin1234'),
      name: 'ผู้ดูแลระบบ',
      role: 'ADMIN',
      active: true,
    },
  });

  const categories = ['ธูปเทียน', 'ผ้าไตร', 'สังฆทาน', 'ของใช้พระ'];
  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: { active: true }, create: { name } });
  }

  const units = [
    ['ห่อ', 'ห่อ'], ['คู่', 'คู่'], ['ใบ', 'ใบ'], ['ชุด', 'ชุด'],
  ];
  for (const [name, symbol] of units) {
    await prisma.unit.upsert({ where: { name }, update: { symbol }, create: { name, symbol } });
  }

  console.log(`Admin ready: ${admin.username}`);
}

main().catch((error) => { console.error(error); process.exit(1); }).finally(() => prisma.$disconnect());
