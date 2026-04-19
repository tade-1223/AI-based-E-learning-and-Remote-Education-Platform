const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function resetAdmin() {
  const hashedPassword = await bcrypt.hash('admin123', 10);
  
  try {
    const admin = await prisma.user.upsert({
      where: { email: 'admin@test.com' },
      update: {
        password: hashedPassword,
        role: 'admin',
      },
      create: {
        email: 'admin@test.com',
        password: hashedPassword,
        name: 'Administrator',
        role: 'admin',
      },
    });
    
    console.log('✅ Admin created/updated successfully!');
    console.log('Email: admin@test.com');
    console.log('Password: admin123');
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

resetAdmin();
