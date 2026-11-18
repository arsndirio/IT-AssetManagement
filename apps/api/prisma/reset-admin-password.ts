import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Resetting admin password...');
  
  const email = 'admin@company.com';
  const newPassword = 'Admin123!';
  
  const user = await prisma.user.findUnique({ where: { email } });
  
  if (!user) {
    console.error(`❌ User with email ${email} not found!`);
    return;
  }
  
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  
  await prisma.user.update({
    where: { email },
    data: { password: hashedPassword }
  });
  
  console.log(`✅ Password for ${email} has been reset to '${newPassword}'`);
}

main()
  .catch((e) => {
    console.error('❌ Reset failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
