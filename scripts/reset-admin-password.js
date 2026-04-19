const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function resetAdminPassword() {
  const hashedPassword = await bcrypt.hash('admin123', 10);

  try {
    const admin = await prisma.user.upsert({
      where: { email: 'admin@test.com' },
      update: {
        password: hashedPassword,
        role: 'admin',
        name: 'Administrator'
      },
      create: {
        email: 'admin@test.com',
        password: hashedPassword,
        name: 'Administrator',
        role: 'admin'
      }
    });

    console.log('✅ Admin password reset successfully!');
    console.log('Email: admin@test.com');
    console.log('Password: admin123');
    console.log('Role:', admin.role);
  } catch (error) {
    console.error('Error resetting admin:', error);
  } finally {
    await prisma.$disconnect();
  }
}

resetAdminPassword();
