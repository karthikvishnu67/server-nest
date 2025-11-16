const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  try {
    const users = await p.user.findMany({ select: { id: true, email: true } });
    console.log(users);
  } catch (e) {
    console.error(e);
  } finally {
    await p.$disconnect();
  }
}

main();
