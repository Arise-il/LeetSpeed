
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


async function seedUsers() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const playerPassword = process.env.SEED_PLAYER_PASSWORD;
  const abdellatifPassword = process.env.SEED_ABDELLATIF_PASSWORD;

  if (!adminPassword || !playerPassword || !abdellatifPassword) {
    throw new Error(
      'SEED_ADMIN_PASSWORD, SEED_PLAYER_PASSWORD, and SEED_ABDELLATIF_PASSWORD are required.',
    );
  }

  const adminPasswordHash = await argon2.hash(adminPassword);
  const playerPasswordHash = await argon2.hash(playerPassword);
  const abdellatifPasswordHash = await argon2.hash(abdellatifPassword);

  await prisma.user.upsert({
    where: { username: 'seed-admin' },
    update: {
      email: 'seed-admin@example.test',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
    create: {
      username: 'seed-admin',
      email: 'seed-admin@example.test',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { username: 'abdellatif' },
    update: {
      email: 'user@example.com',
      passwordHash: abdellatifPasswordHash,
      role: 'PLAYER',
    },
    create: {
      username: 'abdellatif',
      email: 'user@example.com',
      passwordHash: abdellatifPasswordHash,
      role: 'PLAYER',
    },
  });

  for (let i = 1; i <= 5; i++) {
    const username = `seed-player-${i}`;

    await prisma.user.upsert({
      where: { username },
      update: {
        email: `${username}@example.test`,
        passwordHash: playerPasswordHash,
        role: 'PLAYER',
      },
      create: {
        username,
        email: `${username}@example.test`,
        passwordHash: playerPasswordHash,
        role: 'PLAYER',
      },
    });
  }

  console.log('Users seeded.');
}


const paragraphFixtures = [
  {
    key: 'easy-en-1',
    text: 'The sun rises every morning and brings light to the world.',
    difficulty: 'EASY',
    language: 'en',
  },
  {
    key: 'easy-en-2',
    text: 'Learning something new every day makes life more interesting.',
    difficulty: 'EASY',
    language: 'en',
  },
  {
    key: 'easy-fr-1',
    text: 'Le soleil brille et les oiseaux chantent dans les arbres.',
    difficulty: 'EASY',
    language: 'fr',
  },
  {
    key: 'easy-fr-2',
    text: 'Chaque jour est une nouvelle occasion de progresser.',
    difficulty: 'EASY',
    language: 'fr',
  },
  {
    key: 'medium-en-1',
    text: 'Programming requires patience, logical thinking, and consistent practice.',
    difficulty: 'MEDIUM',
    language: 'en',
  },
  {
    key: 'medium-en-2',
    text: 'A reliable application should handle unexpected situations gracefully.',
    difficulty: 'MEDIUM',
    language: 'en',
  },
  {
    key: 'medium-fr-1',
    text: 'La programmation demande de la patience et une bonne organisation.',
    difficulty: 'MEDIUM',
    language: 'fr',
  },
  {
    key: 'hard-en-1',
    text: 'Asynchronous operations introduce concurrency challenges that require careful synchronization.',
    difficulty: 'HARD',
    language: 'en',
  },
  {
    key: 'hard-fr-1',
    text: 'L’optimisation des performances nécessite une analyse rigoureuse des opérations coûteuses.',
    difficulty: 'HARD',
    language: 'fr',
  },
  {
    key: 'hard-fr-2',
    text: 'La gestion cohérente des erreurs améliore considérablement la fiabilité des systèmes distribués.',
    difficulty: 'HARD',
    language: 'fr',
  },
] as const;

async function seedParagraphs() {
  for (const fixture of paragraphFixtures) {
    const existing = await prisma.paragraph.findFirst({
      where: {
        text: fixture.text,
        language: fixture.language,
      },
    });

    const { key, ...data } = fixture;

    if (existing) {
      await prisma.paragraph.update({
        where: { id: existing.id },
        data: {
          difficulty: data.difficulty,
          createdById: null,
        },
      });
    } else {
      await prisma.paragraph.create({
        data: {
          ...data,
          createdById: null,
        },
      });
    }
  }

  const matchFixture = paragraphFixtures.find(
    (paragraph) => paragraph.key === 'medium-en-1',
  );

  if (!matchFixture) {
    throw new Error('Match paragraph fixture not found.');
  }

  const matchParagraph = await prisma.paragraph.findFirst({
    where: {
      text: matchFixture.text,
      language: matchFixture.language,
    },
  });

  if (!matchParagraph) {
    throw new Error('Failed to retrieve the seeded match paragraph.');
  }

  console.log('Ten paragraphs seeded.');

  return matchParagraph;
}

// --------------------------------------------------
// 3. Room and participants
// --------------------------------------------------

async function seedRoomAndMatch(paragraph: {
  id: number;
  text: string;
}) {
  const player1 = await prisma.user.findUnique({
    where: { username: 'seed-player-1' },
  });

  const player2 = await prisma.user.findUnique({
    where: { username: 'seed-player-2' },
  });

  if (!player1 || !player2) {
    throw new Error('Seed players were not found.');
  }

  const room = await prisma.room.upsert({
    where: { roomCode: 'SEED01' },
    update: {
      ownerId: player1.id,
      maxPlayers: 2,
      paragraphMode: 'RANDOM',
      difficulty: 'MEDIUM',
      customParagraph: null,
      maxTime: 60,
      status: 'CLOSED',
      currentMatchId: null,
    },
    create: {
      roomCode: 'SEED01',
      ownerId: player1.id,
      maxPlayers: 2,
      paragraphMode: 'RANDOM',
      difficulty: 'MEDIUM',
      maxTime: 60,
      status: 'CLOSED',
    },
  });

  const joinedAt = new Date('2026-01-01T10:00:00.000Z');
  const leftAt = new Date('2026-01-01T10:01:00.000Z');

  for (const user of [player1, player2]) {
    await prisma.roomParticipant.upsert({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: user.id,
        },
      },
      update: {
        isReady: true,
        joinedAt,
        leftAt,
      },
      create: {
        roomId: room.id,
        userId: user.id,
        isReady: true,
        joinedAt,
        leftAt,
      },
    });
  }
}

  // --------------------------------------------------
  // 4. Finished match and results
  // --------------------------------------------------

  const startedAt = new Date('2026-01-01T10:01:00.000Z');
  const endedAt = new Date('2026-01-01T10:02:00.000Z');

  const matchData = {
    paragraphId: paragraph.id,
    paragraphText: paragraph.text,
    maxTime: 60,
    status: 'FINISHED' as const,
    startedAt,
    endedAt,
    winnerId: player1.id,
  };

  const existingMatch = await prisma.match.findFirst({
    where: {
      roomId: room.id,
      paragraphText: paragraph.text,
    },
  });

  const match = existingMatch
    ? await prisma.match.update({
      where: { id: existingMatch.id },
      data: matchData,
    })
    : await prisma.match.create({
      data: {
        roomId: room.id,
        ...matchData,
      },
    });

  const results = [
    {
      userId: player1.id,
      wpm: 85,
      accuracy: 98.5,
      position: 1,
      finishedAt: new Date('2026-01-01T10:01:45.000Z'),
    },
    {
      userId: player2.id,
      wpm: 72,
      accuracy: 95.0,
      position: 2,
      finishedAt: new Date('2026-01-01T10:01:55.000Z'),
    },
  ];

  for (const result of results) {
    await prisma.matchParticipant.upsert({
      where: {
        matchId_userId: {
          matchId: match.id,
          userId: result.userId,
        },
      },
      update: result,
      create: {
        matchId: match.id,
        ...result,
      },
    });
  }

  console.log('Room, participants, and finished match seeded.');
}

// --------------------------------------------------
// Main
// --------------------------------------------------

async function main() {
  await seedUsers();

  const matchParagraph = await seedParagraphs();

  await seedRoomAndMatch(matchParagraph);

  console.log('All seed data created successfully.');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

