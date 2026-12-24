#!/usr/bin/env node
/*
 * Loads .env into process.env, then runs the given command. With --live first, .env.supabase is
 * loaded before it, so the command runs against the live database.
 * Variables already set in the shell always win, so CI/hosting env vars are never overridden.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const argv = process.argv.slice(2);
const live = argv[0] === '--live';
if (live) argv.shift();
if (live && !fs.existsSync(path.join(__dirname, '..', '.env.supabase'))) {
  console.error('--live needs the live database URLs in backend/.env.supabase');
  process.exit(1);
}

for (const file of live ? ['.env.supabase', '.env'] : ['.env']) {
  const full = path.join(__dirname, '..', file);
  if (fs.existsSync(full)) process.loadEnvFile(full); // never overrides existing keys
}

const [cmd, ...args] = argv;
if (!cmd) {
  console.error('usage: node scripts/with-env.cjs [--live] <command> [...args]');
  process.exit(1);
}
const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
