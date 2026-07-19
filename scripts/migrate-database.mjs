#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("DATABASE_URL is required to run database migrations.");
  process.exit(1);
}

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "database");
const sql = postgres(databaseUrl, {
  max: 1,
  connect_timeout: 20,
  idle_timeout: 20,
});

try {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await markLegacyMigration("001_initial", "public.members");
  await markLegacyMigration("004_role_portals", "public.registrations");
  await markLegacyMigration("009_trainer_plan_assignments", "public.trainee_plan_assignments");
  await markLegacyColumnMigration("002_expand_training_goals", "members", "goals");
  await markLegacyColumnMigration("003_multiple_training_goals", "members", "goals");
  await markLegacyColumnMigration("005_hourly_trainer_availability", "trainer_availability", "availability_date");
  await markLegacyColumnMigration("006_cloud_exercise_generator", "members", "target_sessions_per_week");
  await markLegacyColumnMigration("007_session_experience_assessment", "training_performance_records", "experience_level");
  await markLegacyColumnMigration("008_trainer_controlled_session_completion", "training_check_ins", "workout_finished_at");

  const files = (await readdir(migrationsDir))
    .filter((file) => /^\d{3}_.+\.sql$/.test(file))
    .sort();

  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    const applied = await sql`SELECT 1 FROM schema_migrations WHERE version = ${version} LIMIT 1`;
    if (applied.length) {
      console.log(`Skipping ${version}`);
      continue;
    }

    console.log(`Applying ${version}`);
    const migration = await readFile(path.join(migrationsDir, file), "utf8");
    await sql.begin(async (transaction) => {
      await transaction.unsafe(migration);
      await transaction`INSERT INTO schema_migrations (version) VALUES (${version})`;
    });
  }

  console.log("Database migrations are up to date.");
} finally {
  await sql.end({ timeout: 5 });
}

async function markLegacyMigration(version, tableName) {
  await sql`
    INSERT INTO schema_migrations (version)
    SELECT ${version}
    WHERE to_regclass(${tableName}) IS NOT NULL
    ON CONFLICT DO NOTHING
  `;
}

async function markLegacyColumnMigration(version, tableName, columnName) {
  await sql`
    INSERT INTO schema_migrations (version)
    SELECT ${version}
    WHERE EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ${tableName}
        AND column_name = ${columnName}
    )
    ON CONFLICT DO NOTHING
  `;
}
