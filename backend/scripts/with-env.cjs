#!/usr/bin/env node
/*
 * Loads .env.supabase (preferred) and then .env into process.env, then runs the given command.
 * Prisma's CLI only auto-loads `.env`; this lets `.env.supabase` hold the database URLs.
 * Variables already set in the shell always win, so CI/hosting env vars are never overridden.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

for (const file of ['.env.supabase', '.env']) {
  const full = path.join(__dirname, '..', file);
  if (fs.existsSync(full)) process.loadEnvFile(full); // never overrides existing keys
}

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error('usage: node scripts/with-env.cjs <command> [...args]');
  process.exit(1);
}
const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
