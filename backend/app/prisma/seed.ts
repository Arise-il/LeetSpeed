import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to run the seed.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const admins = ['othman', 'abdellatif'] as const;
const players = ['yassine', 'hamza', 'ayoub', 'salma', 'imane'] as const;

class DemoSeedError extends Error {}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new DemoSeedError('Demo data is disabled in production.');
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const playerPassword = process.env.SEED_PLAYER_PASSWORD;

  if (!adminPassword || !playerPassword) {
    throw new DemoSeedError(
      'SEED_ADMIN_PASSWORD and SEED_PLAYER_PASSWORD are required.',
    );
  }

  const identities = [
    ...admins.map((username) => ({ username, role: 'ADMIN' as const })),
    ...players.map((username) => ({ username, role: 'PLAYER' as const })),
  ].map((account) => ({
    ...account,
    email: `${account.username}@leetspeed.ma`,
  }));

  // Never adopt existing users into a demo friendship or reset their credentials.
  const existing = await prisma.user.findMany({
    where: {
      OR: [
        { username: { in: identities.map((account) => account.username) } },
        { email: { in: identities.map((account) => account.email) } },
      ],
    },
    select: { username: true, email: true, role: true },
  });
  if (existing.length) {
    if (
      existing.length === identities.length &&
      identities.every((account) =>
        existing.some(
          (user) =>
            user.username === account.username &&
            user.email === account.email &&
            user.role === account.role,
        ),
      )
    ) {
      console.log('Demo identities already present. No changes made.');
      return;
    }
    throw new DemoSeedError(
      'Demo identity conflict. No accounts or friendships changed.',
    );
  }

  // Hash outside the transaction. Unique constraints reject concurrent collisions.
  const accounts = await Promise.all(
    identities.map(async (account) => ({
      ...account,
      passwordHash: await argon2.hash(
        account.role === 'ADMIN' ? adminPassword : playerPassword,
      ),
    })),
  );

  await prisma.$transaction(async (tx) => {
    const playerIds: number[] = [];
    const now = new Date();
    for (const account of accounts) {
      const user = await tx.user.create({
        data: { ...account, emailVerifiedAt: now },
        select: { id: true },
      });
      if (account.role === 'PLAYER') playerIds.push(user.id);
    }

    for (const [i, requesterId] of playerIds.entries()) {
      for (const addresseeId of playerIds.slice(i + 1)) {
        await tx.friendship.create({
          data: {
            requesterId,
            addresseeId,
            pairLowId: Math.min(requesterId, addresseeId),
            pairHighId: Math.max(requesterId, addresseeId),
            status: 'ACCEPTED',
            respondedAt: now,
          },
        });
      }
    }
  });
  console.log('Created 2 demo admins, 5 players and 10 friendships.');
}

main()
  .catch((error) => {
    console.error(
      error instanceof DemoSeedError
        ? error.message
        : 'Demo seed failed. Check database access and migrations.',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
