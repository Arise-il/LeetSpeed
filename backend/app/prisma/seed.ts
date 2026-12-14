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

const paragraphFixtures = [
  {
    difficulty: 'EASY',
    text: 'The sun rose over the hills as we made our way to the wide sea. We took our bag of food and sat on the sand. The waves were soft and the air was warm.',
  },
  {
    difficulty: 'EASY',
    text: 'We met at the park after school and sat under a tall green tree. We told jokes, shared our lunch, and made plans for a fun trip to the lake next week.',
  },
  {
    difficulty: 'EASY',
    text: 'Each day is a new chance to learn and grow. Take your time, do your best, and help those who need you. A small act of care can make a very big change.',
  },
  {
    difficulty: 'MEDIUM',
    text: 'At 8 in the morning, our team meets to plan the day, review the notes, and set clear goals. We split the work into small tasks, test each change, and share what we learn. If a bug appears, we write down the steps, check the logs, and ask for help before we move on to the next task with a clear plan.',
  },
  {
    difficulty: 'MEDIUM',
    text: 'During a 30 minute break, we walk through the old town, buy fresh bread, and stop for a cup of mint tea. We talk about our plans, share ideas, and enjoy the fresh air. When it is time to go back to class, we take a short path past the market and reach the school with time to spare to meet our tutor.',
  },
  {
    difficulty: 'MEDIUM',
    text: 'Our club has 4 goals: help new members, build useful skills, share good ideas, and make each event fun. We meet once a week to plan our work and check our progress. Each person can suggest a task, lead a tiny group, or help a friend who needs more time to learn a new skill at a pace that suits them.',
  },
  {
    difficulty: 'HARD',
    text: 'Reliable synchronization across distributed applications requires careful coordination, authentication, and consistent observation. During a controlled experiment, engineers compare 12 independent measurements, inspect the request/response sequence, and calculate the difference between expected and observed behavior. If an unexpected interruption occurs, the team preserves diagnostic information, investigates configuration inconsistencies, and documents each corrective action. The final report explains the limitations of the experiment and proposes improvements for future software deployments.',
  },
  {
    difficulty: 'HARD',
    text: 'Performance optimization begins with comprehensive measurements rather than assumptions about computational efficiency. A developer records 24 observations, compares throughput against latency, and investigates unexpected variations in resource consumption. The team evaluates alternative implementations, identifies unnecessary allocations, and examines the interaction between asynchronous operations and persistent connections. Each adjustment is tested independently; the results are documented in a central and detailed report, including the percentage improvement and the remaining limitations.',
  },
  {
    difficulty: 'HARD',
    text: 'Secure infrastructure depends on authorization, configuration management, and reliable communication between independent services. Before deployment, administrators inspect 5 components, verify the request/response sequence, and confirm that each environment uses appropriate credentials. Unexpected authentication failures are investigated systematically, with particular attention to expiration timestamps and synchronization errors. The team records the circumstances, evaluates potential consequences, and prepares a comprehensive recovery procedure that minimizes disruption to all remote users.',
  },
] as const;

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const playerPassword = process.env.SEED_PLAYER_PASSWORD;

  if (!adminPassword || !playerPassword) {
    throw new Error('SEED_ADMIN_PASSWORD and SEED_PLAYER_PASSWORD are required.');
  }

  // Hash separately for each account, even when the password is shared.
  const accounts = await Promise.all([
    ...admins.map(async (username) => ({
      username,
      role: 'ADMIN' as const,
      passwordHash: await argon2.hash(adminPassword),
    })),
    ...players.map(async (username) => ({
      username,
      role: 'PLAYER' as const,
      passwordHash: await argon2.hash(playerPassword),
    })),
  ]);

  await prisma.$transaction(async (tx) => {
    const playerIds: number[] = [];
    const now = new Date();

    for (const account of accounts) {
      const email = `${account.username}@leetspeed.ma`;
      const user = await tx.user.upsert({
        where: { email },
        update: {
          username: account.username,
          passwordHash: account.passwordHash,
          role: account.role,
          emailVerifiedAt: now,
        },
        create: {
          ...account,
          email,
          emailVerifiedAt: now,
          eloRating: 1000,
        },
        select: { id: true },
      });

      if (account.role === 'PLAYER') playerIds.push(user.id);
    }

    // One accepted friendship per unordered pair (5 choose 2 = 10).
    for (let i = 0; i < playerIds.length; i++) {
      for (let j = i + 1; j < playerIds.length; j++) {
        const requesterId = playerIds[i];
        const addresseeId = playerIds[j];
        const pairLowId = Math.min(requesterId, addresseeId);
        const pairHighId = Math.max(requesterId, addresseeId);

        await tx.friendship.upsert({
          where: {
            pairLowId_pairHighId: { pairLowId, pairHighId },
          },
          update: {
            status: 'ACCEPTED',
            respondedAt: now,
          },
          create: {
            requesterId,
            addresseeId,
            pairLowId,
            pairHighId,
            status: 'ACCEPTED',
            respondedAt: now,
          },
        });
      }
    }

    for (const fixture of paragraphFixtures) {
      const existing = await tx.paragraph.findFirst({
        where: { text: fixture.text, language: 'en' },
        select: { id: true },
      });

      if (existing) {
        await tx.paragraph.update({
          where: { id: existing.id },
          data: { difficulty: fixture.difficulty },
        });
      } else {
        await tx.paragraph.create({
          data: { ...fixture, language: 'en', createdById: null },
        });
      }
    }
  });

  console.log('Seeded 2 admins, 5 players, 10 friendships, and 9 paragraphs.');
  console.log('No rooms, matches, results, or notifications were created.');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
