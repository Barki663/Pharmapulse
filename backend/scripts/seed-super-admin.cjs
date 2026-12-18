const { PrismaClient } = require('@prisma/client');
const { randomBytes, scryptSync } = require('node:crypto');

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
}

async function main() {
  const { SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PHONE, SUPER_ADMIN_PASSWORD } = process.env;
  if (!SUPER_ADMIN_NAME || !SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD) {
    throw new Error('Set SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD before seeding.');
  }
  if (SUPER_ADMIN_PASSWORD.length < 12) throw new Error('Super Admin password must be at least 12 characters.');
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findFirst({ where: { platformRole: 'SUPER_ADMIN' } });
    if (existing) throw new Error('A Super Admin already exists. Use the controlled account recovery process instead.');
    await prisma.user.create({ data: {
      fullName: SUPER_ADMIN_NAME,
      email: SUPER_ADMIN_EMAIL.toLowerCase(),
      phone: SUPER_ADMIN_PHONE || null,
      passwordHash: hashPassword(SUPER_ADMIN_PASSWORD),
      platformRole: 'SUPER_ADMIN',
      isActive: true,
      mustChangePassword: false,
    } });
    process.stdout.write('Initial Super Admin created. Remove bootstrap credentials from the environment.\n');
  } finally { await prisma.$disconnect(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
