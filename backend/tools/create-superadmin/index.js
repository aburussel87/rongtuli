#!/usr/bin/env node
/*
 * Creates the FIRST super admin. Further super admins and staff are added from the admin
 * panel (Staff page) by a super admin.
 *
 *   npm create superadmin <username> <password> [--email you@gmail.com] [--name "Full Name"] [--phone +8801XXXXXXXXX]
 *
 * - Upserts the account by username and sets the password (re-run to recover a lost password).
 * - Refuses if a different super admin already exists: add more from the admin panel instead.
 * - Validates password strength (12+ chars, 3 of: lower, upper, digit, symbol; no username).
 * Runs against the database in .env of the backend folder it's run from (this computer's).
 * For the live database in .env.supabase, put DB=live in front: DB=live npm create superadmin ...
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const cwd = process.cwd();
const live = process.env.DB === 'live';
for (const file of live ? ['.env.supabase', '.env'] : ['.env']) {
  const full = path.join(cwd, file);
  if (file === '.env.supabase' && !fs.existsSync(full)) {
    console.error('\n✖ DB=live needs the live database URLs in .env.supabase\n');
    process.exit(1);
  }
  if (fs.existsSync(full)) process.loadEnvFile(full);
}

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

function strengthProblem(password, username) {
  if (password.length < 12) return 'Password must be at least 12 characters';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'Password is too long (72 bytes max)';
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes < 3) return 'Use at least three of: lowercase, uppercase, digits, symbols';
  if (password.toLowerCase().includes(username.toLowerCase())) return 'Password must not contain the username';
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const m = /^--(email|name|phone)(?:=(.*))?$/.exec(args[i]);
    if (m) flags[m[1]] = m[2] !== undefined ? m[2] : args[++i];
    else positional.push(args[i]);
  }
  const [rawUsername, password] = positional;
  if (!rawUsername || !password) {
    fail('Usage: npm create superadmin <username> <password> [--email you@gmail.com] [--name "Full Name"] [--phone +8801XXXXXXXXX]');
  }
  const email = flags.email ? String(flags.email).trim().toLowerCase() : undefined;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email address');
  const phone = flags.phone ? String(flags.phone).replace(/[\s()-]/g, '') : undefined;
  if (phone && !/^\+?\d{7,15}$/.test(phone)) fail('Phone must have 7–15 digits, optionally starting with +');
  const name = flags.name ? String(flags.name).trim().slice(0, 60) : undefined;
  const username = rawUsername.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/.test(username)) {
    fail('Username must be 3–30 characters: letters, numbers, dots and underscores');
  }
  const problem = strengthProblem(password, username);
  if (problem) fail(problem);
  if (!process.env.DATABASE_URL) fail('DATABASE_URL is not set (run this from the backend folder)');

  // Resolve dependencies from the backend project, not from this tool's folder.
  const req = require('node:module').createRequire(path.join(cwd, 'package.json'));
  const { PrismaClient } = req('@prisma/client');
  const bcrypt = req('bcrypt');
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const prisma = new PrismaClient({ datasourceUrl: url });

  try {
    const existing = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    if (existing && existing.username !== username) {
      fail(`A super admin already exists (@${existing.username}). Add more super admins from the admin panel's Staff page.`);
    }
    // Member and staff accounts are separate: a member may have the same username or email.
    const staff = { role: { not: 'USER' } };
    const target = await prisma.user.findFirst({ where: { username, ...staff } });
    if (email) {
      const owner = await prisma.user.findFirst({ where: { email, ...staff } });
      if (owner && owner.username !== username) fail(`${email} already belongs to staff account @${owner.username}`);
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = target
      ? await prisma.user.update({
          where: { id: target.id },
          data: {
            passwordHash,
            role: 'SUPER_ADMIN',
            isActive: true,
            suspendedUntil: null,
            mustChangePassword: false,
            ...(email ? { email } : {}),
            ...(name ? { displayName: name } : {}),
            ...(phone ? { phone } : {}),
          },
        })
      : await prisma.user.create({
          data: {
            username,
            email: email || `${username}@admin.local`,
            displayName: name || 'Super Admin',
            phone: phone || null,
            passwordHash,
            role: 'SUPER_ADMIN',
            adultConfirmedAt: new Date(),
          },
        });
    console.log(`\n✔ Super admin @${user.username} is ready in the ${live ? 'LIVE' : 'local'} database. Sign in to the admin panel with this username.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => fail(err.message));
