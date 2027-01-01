import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting database seed...\n');

  // ============================================================================
  // EXERCISE FAMILIES
  // ============================================================================
  console.log('👨‍👩‍👧‍👦 Seeding Exercise Families...');

  const families = [
    {
      name: 'Squat',
      slug: 'squat',
      description: 'Lower body exercise family focusing on hip and knee flexion, targeting quads, glutes, and hamstrings.'
    },
    {
      name: 'Push-up',
      slug: 'push-up',
      description: 'Upper body pushing exercise family targeting chest, shoulders, and triceps through horizontal pressing movements.'
    },
    {
      name: 'Plank',
      slug: 'plank',
      description: 'Core stability exercise family focusing on isometric holds and anti-rotation movements.'
    },
    {
      name: 'Lunge',
      slug: 'lunge',
      description: 'Single-leg lower body exercise family emphasizing balance, stability, and unilateral strength.'
    },
    {
      name: 'Pull-up',
      slug: 'pull-up',
      description: 'Upper body pulling exercise family targeting back, lats, and biceps through vertical pulling movements.'
    },
    {
      name: 'Burpee',
      slug: 'burpee',
      description: 'Full-body explosive exercise family combining squat, plank, and jump movements for cardio and strength.'
    },
    {
      name: 'Leg Raise',
      slug: 'leg-raise',
      description: 'Core exercise family focusing on lower abdominal strength through hip flexion and leg lifting movements.'
    }
  ];

  for (const family of families) {
    await prisma.exerciseFamily.upsert({
      where: { slug: family.slug },
      update: family,
      create: family
    });
    console.log(`  ✓ Created: ${family.name} Family`);
  }

  console.log(`\n✅ Seeded ${families.length} exercise families\n`);

  console.log('🎉 Database seed completed successfully!\n');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
