/**
 * Idempotent seed: reference data plus a small demo marketplace (artists, artworks, a commission
 * in progress, orders). Safe to run repeatedly: everything is upserted or created only when
 * missing. It never creates or touches the super admin (use `npm create superadmin`).
 *
 * Usage: npm run seed
 */
import { PrismaClient, type ArtworkCategory, type ListingType, type MadeHow } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { validateEnv } from '../src/config/env.validation';
import { runtimeDatabaseUrl } from '../src/database/database-url';
import { pictureUrl } from '../src/artworks/picture-url';
import { StorageService } from '../src/storage/storage.service';
import { artSvg, type ArtKey } from './seed-art';

const env = validateEnv(process.env as Record<string, unknown>);
const prisma = new PrismaClient({ datasourceUrl: runtimeDatabaseUrl(env.DIRECT_URL ?? env.DATABASE_URL) });
// StorageService only needs a `get(key)`; the validated env object provides it.
const storage = new StorageService({ get: (key: keyof typeof env) => env[key] } as never);

const DEMO_PASSWORD = 'studiolane-demo';
const day = 86_400_000;

interface ArtistSeed {
  username: string;
  displayName: string;
  email: string;
  location: string;
  bio: string;
  commissionsOpen: boolean;
  packages?: { name: string; description: string; priceCents: number; turnaroundDays: number }[];
}

const ARTISTS: ArtistSeed[] = [
  {
    username: 'miraokafor',
    displayName: 'Mira Okafor',
    email: 'mira@example.com',
    location: 'Lagos, Nigeria',
    bio: 'Gouache painter. Quiet landscapes, big skies, and the occasional salt flat. Commissions open for portraits and pet paintings.',
    commissionsOpen: true,
    packages: [
      { name: 'Pet portrait', description: 'Gouache on paper, A4', priceCents: 900000, turnaroundDays: 14 },
      { name: 'Full-colour illustration', description: 'Digital, up to 3000 px', priceCents: 1800000, turnaroundDays: 21 },
      { name: 'Small landscape panel', description: 'Gouache on panel, 30 × 20 cm', priceCents: 2600000, turnaroundDays: 28 },
    ],
  },
  {
    username: 'tomasdraws',
    displayName: 'Tomás Reyes',
    email: 'tomas@example.com',
    location: 'Valencia, Spain',
    bio: 'Risograph prints and shapes that bump into each other. Small editions, always signed.',
    commissionsOpen: true,
    packages: [{ name: 'Two-colour riso poster', description: 'A3, edition of 20 for you', priceCents: 1500000, turnaroundDays: 21 }],
  },
  {
    username: 'jinpark.art',
    displayName: 'Jin Park',
    email: 'jin@example.com',
    location: 'Seoul, South Korea',
    bio: 'Digital painter. Night birds, quiet harbours and wallpapers for your phone.',
    commissionsOpen: true,
    packages: [
      { name: 'Phone wallpaper', description: 'Digital, 1290 × 2796 px', priceCents: 450000, turnaroundDays: 7 },
      { name: 'Book cover illustration', description: 'Digital, print-ready', priceCents: 3200000, turnaroundDays: 30 },
    ],
  },
  {
    username: 'lena.sorensen',
    displayName: 'Lena Sorensen',
    email: 'lena@example.com',
    location: 'Oslo, Norway',
    bio: 'Ink and pattern. Studies from the ceramics studio next door.',
    commissionsOpen: true,
    packages: [{ name: 'Ink pattern study', description: 'Ink on paper, A4', priceCents: 750000, turnaroundDays: 10 }],
  },
  {
    username: 'devkapoor',
    displayName: 'Dev Kapoor',
    email: 'dev@example.com',
    location: 'Pune, India',
    bio: 'Pixel art and flat colour. Game backgrounds and album art.',
    commissionsOpen: true,
    packages: [{ name: 'Pixel scene', description: '320 × 180, upscaled', priceCents: 1200000, turnaroundDays: 14 }],
  },
  {
    username: 'ana.beltran',
    displayName: 'Ana Beltrán',
    email: 'ana@example.com',
    location: 'Quito, Ecuador',
    bio: 'Watercolour, mostly suns. Prints made in small batches at a local studio.',
    commissionsOpen: true,
    packages: [{ name: 'Watercolour postcard', description: 'Watercolour, A6', priceCents: 400000, turnaroundDays: 7 }],
  },
];

interface ListingSeed {
  type: ListingType;
  name: string;
  details?: string;
  priceCents: number;
  shippingCents?: number;
  editionSize?: number;
  returnDays?: number;
}

interface ArtworkSeed {
  slug: string;
  artist: string;
  title: string;
  description: string;
  category: ArtworkCategory;
  medium: string;
  size?: string;
  madeHow: MadeHow;
  tags: string[];
  art: ArtKey;
  extraArt?: ArtKey[];
  shipsFrom?: string;
  shippingDays?: string;
  ageDays: number;
  listings: ListingSeed[];
  licence?: 'PERSONAL' | 'COMMERCIAL_ON_REQUEST';
}

const ARTWORKS: ArtworkSeed[] = [
  {
    slug: 'dusk-over-the-salt-flats',
    artist: 'miraokafor',
    title: 'Dusk Over the Salt Flats',
    description: 'Three weeks on this one. The salt crust was the hardest part to get right; ended up building it from layered dry-brush.',
    category: 'PAINTING',
    medium: 'Gouache on birch panel',
    size: '40 × 30 cm, unframed',
    madeHow: 'BY_HAND',
    tags: ['landscape', 'dusk', 'gouache'],
    art: 'dusk',
    extraArt: ['splitSky', 'nightHeron'],
    shipsFrom: 'Lagos, Nigeria',
    shippingDays: '5 to 9 days',
    ageDays: 0.1,
    licence: 'COMMERCIAL_ON_REQUEST',
    listings: [
      { type: 'ORIGINAL', name: 'Original painting', details: '1 of 1 · ships in a protective crate', priceCents: 3400000, shippingCents: 380000, returnDays: 14 },
      { type: 'PRINT', name: 'Giclée print, A3', details: 'Cotton rag paper · signed', priceCents: 450000, shippingCents: 90000, editionSize: 100 },
      { type: 'PRINT', name: 'Giclée print, A2', details: 'Cotton rag paper · signed', priceCents: 700000, shippingCents: 120000, editionSize: 50 },
    ],
  },
  {
    slug: 'tea-break-no-4',
    artist: 'tomasdraws',
    title: 'Tea Break No. 4',
    description: 'New riso run is in. Only 50 of these, each one numbered and signed.',
    category: 'PRINTMAKING',
    medium: 'Three-colour risograph',
    size: 'A3',
    madeHow: 'BY_HAND',
    tags: ['risograph', 'print', 'shapes'],
    art: 'teaBreak',
    shipsFrom: 'Valencia, Spain',
    shippingDays: '3 to 7 days',
    ageDays: 0.2,
    listings: [{ type: 'PRINT', name: 'Risograph print, A3', details: 'Numbered and signed', priceCents: 280000, shippingCents: 60000, editionSize: 50 }],
  },
  {
    slug: 'night-heron',
    artist: 'jinpark.art',
    title: 'Night Heron',
    description: 'Wallpaper pack out now: five sizes included. Prints from ৳2,400 on the artwork page.',
    category: 'ILLUSTRATION',
    medium: 'Digital, 6000 × 4500 px',
    madeHow: 'DIGITAL_BY_ME',
    tags: ['night', 'wallpaper', 'digital'],
    art: 'nightHeron',
    ageDays: 1,
    listings: [
      { type: 'DIGITAL', name: 'Digital download', details: '6000 × 4500 px, five sizes', priceCents: 120000 },
      { type: 'PRINT', name: 'Art print, A4', details: 'Matte paper', priceCents: 240000, shippingCents: 70000, editionSize: 200 },
    ],
  },
  {
    slug: 'kiln-study',
    artist: 'lena.sorensen',
    title: 'Kiln Study',
    description: 'Pattern study from the glaze racks next door.',
    category: 'DRAWING',
    medium: 'Ink on paper',
    size: '30 × 40 cm',
    madeHow: 'BY_HAND',
    tags: ['ink', 'pattern', 'stripes'],
    art: 'kilnStudy',
    shipsFrom: 'Oslo, Norway',
    ageDays: 2,
    listings: [{ type: 'ORIGINAL', name: 'Original drawing', details: '1 of 1', priceCents: 850000, shippingCents: 150000 }],
  },
  {
    slug: 'green-fold',
    artist: 'miraokafor',
    title: 'Green Fold',
    description: 'A study in two greens and one fold.',
    category: 'PAINTING',
    medium: 'Gouache on paper',
    madeHow: 'BY_HAND',
    tags: ['abstract', 'green', 'gouache'],
    art: 'greenFold',
    shipsFrom: 'Lagos, Nigeria',
    ageDays: 3,
    listings: [{ type: 'PRINT', name: 'Giclée print, A3', details: 'Cotton rag paper · signed', priceCents: 450000, shippingCents: 90000, editionSize: 100 }],
  },
  {
    slug: 'harbour-late',
    artist: 'lena.sorensen',
    title: 'Harbour, Late',
    description: 'The ferry lights go off one by one.',
    category: 'PAINTING',
    medium: 'Ink and gouache',
    size: '40 × 30 cm',
    madeHow: 'BY_HAND',
    tags: ['night', 'harbour'],
    art: 'harbour',
    shipsFrom: 'Oslo, Norway',
    ageDays: 4,
    listings: [{ type: 'ORIGINAL', name: 'Original painting', details: '1 of 1', priceCents: 2100000, shippingCents: 250000 }],
  },
  {
    slug: 'sun-spiral',
    artist: 'jinpark.art',
    title: 'Sun Spiral',
    description: 'Every colour I had left on the palette that day.',
    category: 'ILLUSTRATION',
    medium: 'Acrylic on canvas',
    size: '50 × 50 cm',
    madeHow: 'BY_HAND',
    tags: ['colour', 'spiral', 'acrylic'],
    art: 'sunSpiral',
    shipsFrom: 'Seoul, South Korea',
    ageDays: 5,
    listings: [{ type: 'ORIGINAL', name: 'Original painting', details: '1 of 1', priceCents: 1200000, shippingCents: 300000 }],
  },
  {
    slug: 'orange-hour',
    artist: 'ana.beltran',
    title: 'Orange Hour',
    description: 'Late afternoon from the studio roof.',
    category: 'PAINTING',
    medium: 'Watercolour',
    madeHow: 'BY_HAND',
    tags: ['watercolour', 'sun'],
    art: 'orangeHour',
    shipsFrom: 'Quito, Ecuador',
    ageDays: 6,
    listings: [
      { type: 'PRINT', name: 'Giclée print, A2', details: 'Watercolour paper', priceCents: 600000, shippingCents: 120000, editionSize: 30 },
    ],
  },
  {
    slug: 'marigold',
    artist: 'ana.beltran',
    title: 'Marigold',
    description: 'Phone and desktop wallpaper.',
    category: 'ILLUSTRATION',
    medium: 'Digital watercolour',
    madeHow: 'DIGITAL_BY_ME',
    tags: ['wallpaper', 'sun', 'digital'],
    art: 'marigold',
    ageDays: 7,
    listings: [{ type: 'DIGITAL', name: 'Digital download', details: 'Phone + desktop sizes', priceCents: 180000 }],
  },
  {
    slug: 'split-sky',
    artist: 'devkapoor',
    title: 'Split Sky',
    description: 'Flat colour, one hard line.',
    category: 'PIXEL_ART',
    medium: 'Digital',
    madeHow: 'DIGITAL_BY_ME',
    tags: ['flat', 'minimal', 'pixel art'],
    art: 'splitSky',
    ageDays: 8,
    listings: [{ type: 'DIGITAL', name: 'Digital download', details: '4K wallpaper', priceCents: 90000 }],
  },
  {
    slug: 'two-moons',
    artist: 'tomasdraws',
    title: 'Two Moons',
    description: 'Riso, two drums, a lot of misregistration (on purpose).',
    category: 'PRINTMAKING',
    medium: 'Two-colour risograph',
    size: 'A3',
    madeHow: 'BY_HAND',
    tags: ['risograph', 'print'],
    art: 'twoMoons',
    shipsFrom: 'Valencia, Spain',
    ageDays: 9,
    listings: [{ type: 'PRINT', name: 'Risograph print, A3', details: 'Edition of 40', priceCents: 320000, shippingCents: 60000, editionSize: 40 }],
  },
  {
    slug: 'hill-stripe',
    artist: 'devkapoor',
    title: 'Hill Stripe',
    description: 'From a game background I never finished.',
    category: 'PIXEL_ART',
    medium: 'Pixel art, printed',
    madeHow: 'DIGITAL_BY_ME',
    tags: ['pixel art', 'stripes'],
    art: 'hillStripe',
    shipsFrom: 'Pune, India',
    ageDays: 10,
    listings: [{ type: 'PRINT', name: 'Art print, A3', details: 'Matte paper', priceCents: 380000, shippingCents: 80000, editionSize: 75 }],
  },
];

async function renderArt(key: ArtKey, watermark = false) {
  const { svg } = artSvg(key);
  let img = sharp(Buffer.from(svg)).resize({ width: watermark ? 1200 : 1600, height: 1600, fit: 'inside' });
  if (watermark) {
    const { data, info } = await img.png().toBuffer({ resolveWithObject: true });
    const mark = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}"><text x="50%" y="50%" text-anchor="middle" font-family="Helvetica" font-size="${Math.round(info.width / 14)}" font-weight="700" fill="#fff" fill-opacity=".35" transform="rotate(-30 ${info.width / 2} ${info.height / 2})">tulio · preview</text></svg>`,
    );
    img = sharp(data).composite([{ input: mark }]);
  }
  const { data, info } = await img.webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

async function upsertArtists() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const ids: Record<string, string> = {};
  for (const a of ARTISTS) {
    const user = await prisma.user.upsert({
      where: { username_role: { username: a.username, role: 'USER' } },
      update: {},
      create: {
        username: a.username,
        email: a.email,
        displayName: a.displayName,
        passwordHash: hash,
        bio: a.bio,
        location: a.location,
        adultConfirmedAt: new Date(),
        commissionsOpen: a.commissionsOpen,
        commissionSlots: a.username === 'miraokafor' ? 5 : 3,
        createdAt: new Date('2024-03-01T10:00:00Z'),
      },
    });
    ids[a.username] = user.id;
    const existing = await prisma.commissionPackage.count({ where: { artistId: user.id } });
    if (existing === 0 && a.packages) {
      await prisma.commissionPackage.createMany({
        data: a.packages.map((p, position) => ({ ...p, artistId: user.id, position })),
      });
    }
  }

  // A buyer-only account for trying checkout and commissions.
  const buyer = await prisma.user.upsert({
    where: { username_role: { username: 'sam.buyer', role: 'USER' } },
    update: {},
    create: {
      username: 'sam.buyer',
      email: 'sam@example.com',
      displayName: 'Sam Carter',
      passwordHash: hash,
      location: 'Manchester, UK',
      adultConfirmedAt: new Date(),
    },
  });
  ids['sam.buyer'] = buyer.id;

  // Mira's profile banner.
  const mira = await prisma.user.findUniqueOrThrow({ where: { id: ids.miraokafor } });
  if (!mira.bannerUrl) {
    const banner = await renderArt('banner');
    const stored = await storage.upload('banners', 'webp', banner.buffer, 'image/webp');
    await prisma.user.update({ where: { id: mira.id }, data: { bannerUrl: stored.publicUrl, bannerPath: stored.path } });
  }
  return ids;
}

async function upsertArtworks(ids: Record<string, string>) {
  const artworkIds: Record<string, string> = {};
  for (const a of ARTWORKS) {
    const existing = await prisma.artwork.findUnique({ where: { slug: a.slug } });
    if (existing) {
      artworkIds[a.slug] = existing.id;
      continue;
    }
    const hasDigital = a.listings.some((l) => l.type === 'DIGITAL');
    const keys = [a.art, ...(a.extraArt ?? [])];
    const images = [];
    for (const [i, key] of keys.entries()) {
      const img = await renderArt(key, hasDigital);
      const stored = await storage.upload('artworks', 'webp', img.buffer, 'image/webp');
      const id = randomUUID();
      images.push({ id, path: stored.path, url: pictureUrl(id, stored.path, false), width: img.width, height: img.height, position: i, rendition: hasDigital ? '1200:TILED' : '2000:NONE' });
    }
    let downloadPath: string | null = null;
    if (hasDigital) {
      const full = await sharp(Buffer.from(artSvg(a.art).svg)).png().toBuffer();
      downloadPath = (await storage.upload('downloads', 'png', full, 'image/png')).path;
    }
    const publishedAt = new Date(Date.now() - a.ageDays * day);
    const listings = a.listings.map((l, position) => ({
      type: l.type,
      name: l.name,
      details: l.details,
      priceCents: l.priceCents,
      shippingCents: l.shippingCents ?? 0,
      editionSize: l.type === 'ORIGINAL' ? 1 : l.type === 'DIGITAL' ? null : (l.editionSize ?? null),
      returnDays: l.returnDays ?? null,
      position,
    }));
    const created = await prisma.artwork.create({
      data: {
        slug: a.slug,
        artistId: ids[a.artist],
        title: a.title,
        description: a.description,
        category: a.category,
        medium: a.medium,
        size: a.size,
        year: 2026,
        tags: a.tags,
        madeHow: a.madeHow,
        humanMadeConfirmedAt: publishedAt,
        approvedAt: publishedAt,
        licence: a.licence ?? 'PERSONAL',
        shipsFrom: a.shipsFrom,
        shippingDays: a.shippingDays,
        displaySize: 2000,
        watermark: 'NONE',
        status: 'PUBLISHED',
        publishedAt,
        createdAt: publishedAt,
        downloadPath,
        priceFromCents: Math.min(...listings.map((l) => l.priceCents)),
        images: { create: images },
        listings: { create: listings },
      },
    });
    artworkIds[a.slug] = created.id;
    console.log(`  + artwork ${a.title}`);
  }
  return artworkIds;
}

async function socialGraph(ids: Record<string, string>, artworkIds: Record<string, string>) {
  const people = Object.values(ids);
  // Everyone follows Mira; the buyer follows everyone.
  const pairs: [string, string][] = [];
  for (const p of people) if (p !== ids.miraokafor) pairs.push([p, ids.miraokafor]);
  for (const a of ARTISTS) if (ids[a.username] !== ids['sam.buyer']) pairs.push([ids['sam.buyer'], ids[a.username]]);
  pairs.push([ids['ana.beltran'], ids['jinpark.art']], [ids.devkapoor, ids.tomasdraws]);
  await prisma.follow.createMany({
    data: pairs.map(([followerId, followeeId]) => ({ followerId, followeeId })),
    skipDuplicates: true,
  });

  // Likes: a spread so Trending has an order.
  const likes: { userId: string; artworkId: string }[] = [];
  const slugs = Object.keys(artworkIds);
  slugs.forEach((slug, i) => {
    people.slice(0, Math.max(1, people.length - (i % people.length))).forEach((userId) => {
      likes.push({ userId, artworkId: artworkIds[slug] });
    });
  });
  await prisma.like.createMany({ data: likes, skipDuplicates: true });

  const dusk = artworkIds['dusk-over-the-salt-flats'];
  if ((await prisma.comment.count({ where: { artworkId: dusk } })) === 0) {
    await prisma.comment.createMany({
      data: [
        { artworkId: dusk, authorId: ids['ana.beltran'], body: 'Is the A3 print on cotton paper? Thinking of getting one for my studio.', createdAt: new Date(Date.now() - 3600_000) },
        { artworkId: dusk, authorId: ids['jinpark.art'], body: 'The way the horizon glows against that cold blue is wonderful.', createdAt: new Date(Date.now() - 1800_000) },
      ],
    });
  }
}

async function demoCommerce(ids: Record<string, string>, artworkIds: Record<string, string>) {
  const mira = ids.miraokafor;
  if ((await prisma.commission.count({ where: { artistId: mira } })) > 0) return;

  // A commission waiting at sketch review, like the mockup.
  const pkg = await prisma.commissionPackage.findFirstOrThrow({ where: { artistId: mira, name: 'Pet portrait' } });
  const started = new Date(Date.now() - 6 * day);
  const biscuit = await prisma.commission.create({
    data: {
      buyerId: ids['ana.beltran'],
      artistId: mira,
      packageId: pkg.id,
      packageName: pkg.name,
      title: 'Pet portrait: Biscuit',
      brief: 'Biscuit, our grey tabby, sitting on the windowsill in warm evening light. Soft colours, a bit of blue in the shadows.',
      intendedUse: 'PERSONAL',
      startingPriceCents: 900000,
      quoteCents: 900000,
      paidCents: 900000,
      platformFeeCents: 0,
      dueDate: new Date('2027-01-05'),
      status: 'SKETCH_REVIEW',
      quotedAt: new Date(started.getTime() + day),
      acceptedAt: new Date(started.getTime() + 2 * day),
      paidAt: new Date(started.getTime() + 2 * day),
      sketchDeliveredAt: new Date(Date.now() - 3 * 3600_000),
      createdAt: started,
    },
  });
  const sketch = await renderArt('sketch');
  const stored = await storage.upload('commissions/sketches', 'webp', sketch.buffer, 'image/webp');
  await prisma.commissionAsset.create({
    data: { commissionId: biscuit.id, kind: 'SKETCH', path: stored.path, width: sketch.width, height: sketch.height },
  });
  for (const key of ['orangeHour', 'splitSky', 'teaBreak'] as ArtKey[]) {
    const ref = await renderArt(key);
    const s = await storage.upload('commissions/references', 'webp', ref.buffer, 'image/webp');
    await prisma.commissionAsset.create({ data: { commissionId: biscuit.id, kind: 'REFERENCE', path: s.path, width: ref.width, height: ref.height } });
  }
  await prisma.conversation.create({
    data: {
      commissionId: biscuit.id,
      lastMessageAt: new Date(Date.now() - 2 * 3600_000),
      participants: { create: [{ userId: ids['ana.beltran'] }, { userId: mira, lastReadAt: new Date() }] },
      messages: {
        create: [
          { body: 'Ana Beltrán sent a commission request for “Pet portrait”.', isSystem: true, createdAt: started },
          { body: 'Mira Okafor sent a quote: $90.00, due 2027-01-05.', isSystem: true, createdAt: new Date(started.getTime() + day) },
          { body: 'Ana Beltrán accepted the quote and paid $90.00. Tulio holds the payment until you both confirm the finished piece.', isSystem: true, createdAt: new Date(started.getTime() + 2 * day) },
          { senderId: mira, body: 'Sketch is up! I went with Biscuit mid-yawn since it matches your photo best. Happy to change the angle.', createdAt: new Date(Date.now() - 3 * 3600_000) },
          { senderId: ids['ana.beltran'], body: "Perfect, that's exactly her. Looking now.", createdAt: new Date(Date.now() - 2 * 3600_000) },
        ],
      },
    },
  });
  // A fresh request waiting for Mira's reply.
  const landscape = await prisma.commissionPackage.findFirstOrThrow({ where: { artistId: mira, name: 'Small landscape panel' } });
  const album = await prisma.commission.create({
    data: {
      buyerId: ids.devkapoor,
      artistId: mira,
      packageId: landscape.id,
      packageName: landscape.name,
      title: 'Album cover, landscape',
      brief: 'Cover art for our band’s first EP: a wide, empty salt flat at dawn. Square crop, room for the title at the top.',
      intendedUse: 'COMMERCIAL',
      budgetCents: 2600000,
      startingPriceCents: 2600000,
    },
  });
  await prisma.conversation.create({
    data: {
      commissionId: album.id,
      participants: { create: [{ userId: ids.devkapoor }, { userId: mira }] },
      messages: { create: [{ body: 'Dev Kapoor sent a commission request for “Small landscape panel”.', isSystem: true }] },
    },
  });

  // Two jobs on the board, one with an application.
  const inDays = (n: number) => new Date(new Date(Date.now() + n * day).toISOString().slice(0, 10));
  const cafe = await prisma.jobPost.create({
    data: {
      posterId: ids.devkapoor,
      title: 'Mural sketch for a small café',
      description: 'We are opening a café in spring and want a sketch for the back wall, about 3 × 2 metres. Plants, warm colours, nothing too busy. We paint it ourselves from your drawing.',
      category: 'ILLUSTRATION',
      budgetMinCents: 1500000,
      budgetMaxCents: 3000000,
      deadline: inDays(21),
    },
  });
  await prisma.jobApplication.create({
    data: {
      jobId: cafe.id,
      artistId: mira,
      message: 'I have drawn two café walls before and would love to do this one. First sketch within a week.',
      priceCents: 2200000,
      dueDate: inDays(35),
    },
  });
  await prisma.jobPost.create({
    data: {
      posterId: ids['ana.beltran'],
      title: 'Six pixel-art icons for a mobile game',
      description: 'A cosy fishing game needs six 64 × 64 icons: rod, bait, basket, boat, lantern and map. You get the palette and two finished icons as a guide.',
      category: 'PIXEL_ART',
      budgetMinCents: 600000,
      budgetMaxCents: 900000,
      deadline: inDays(10),
      maxApplications: 8,
    },
  });

  // A few orders for the seller dashboard.
  const listings = await prisma.listing.findMany({ where: { artwork: { artistId: mira } }, include: { artwork: { include: { images: { take: 1 } } } } });
  const a3 = listings.find((l) => l.artworkId === artworkIds['green-fold'])!;
  const duskA2 = listings.find((l) => l.name === 'Giclée print, A2')!;
  const make = async (buyer: string, listing: typeof a3, status: 'PAID' | 'DELIVERED' | 'COMPLETED', agoDays: number) => {
    const created = new Date(Date.now() - agoDays * day);
    const order = await prisma.order.create({
      data: {
        checkoutId: randomUUID(),
        buyerId: buyer,
        sellerId: mira,
        status,
        subtotalCents: listing.priceCents,
        shippingCents: listing.shippingCents,
        totalCents: listing.priceCents + listing.shippingCents,
        platformFeeCents: 0,
        contactEmail: 'buyer@example.com',
        shipName: 'Demo Buyer',
        shipStreet: '1 Example Street',
        shipCity: 'Manchester',
        shipPostcode: 'M1 1AA',
        shipCountry: 'United Kingdom',
        paymentRef: `test_${randomUUID()}`,
        createdAt: created,
        ...(status !== 'PAID' ? { shippedAt: new Date(created.getTime() + day), deliveredAt: new Date(created.getTime() + 4 * day) } : {}),
        ...(status === 'COMPLETED' ? { confirmedAt: new Date(created.getTime() + 5 * day) } : {}),
        items: {
          create: {
            listingId: listing.id,
            artworkId: listing.artworkId,
            artworkTitle: listing.artwork.title,
            listingName: listing.name,
            type: listing.type,
            unitPriceCents: listing.priceCents,
            imageUrl: listing.artwork.images[0]?.url,
          },
        },
      },
    });
    await prisma.listing.update({ where: { id: listing.id }, data: { soldCount: { increment: 1 } } });
    // Delivered ones are still held: the buyer has to confirm.
    if (status === 'COMPLETED') {
      await prisma.payout.create({
        data: {
          sellerId: mira,
          orderId: order.id,
          amountCents: listing.priceCents + listing.shippingCents,
          feeCents: 0,
          description: `Order #${order.number}`,
          availableAt: new Date(created.getTime() + 7 * day),
          status: 'PAID',
          paidAt: new Date(created.getTime() + 7 * day),
        },
      });
    }
    return order;
  };
  await make(ids.tomasdraws, duskA2, 'COMPLETED', 12);
  const delivered = await make(ids['lena.sorensen'], a3, 'DELIVERED', 5);
  await make(ids['sam.buyer'], a3, 'PAID', 1);
  await prisma.review.upsert({
    where: { orderId: delivered.id },
    update: {},
    create: { authorId: ids['lena.sorensen'], artistId: mira, orderId: delivered.id, rating: 5, body: 'Packed beautifully and arrived early.', kind: 'Print' },
  });
  await prisma.review.create({
    data: { authorId: ids.devkapoor, artistId: mira, rating: 5, body: 'Clear updates at every step and the final piece is better than I imagined.', kind: 'Commission' },
  });
}

async function main() {
  console.log('Seeding (images go to Cloudflare R2)…');
  await storage.onModuleInit();
  await prisma.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  await prisma.discountCode.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: { code: 'WELCOME10', percentOff: 10 },
  });
  const ids = await upsertArtists();
  const artworkIds = await upsertArtworks(ids);
  await socialGraph(ids, artworkIds);
  await demoCommerce(ids, artworkIds);
  console.log('\nDone. Demo members (password "%s"):', DEMO_PASSWORD);
  console.log('  ' + [...ARTISTS.map((a) => a.username), 'sam.buyer'].join(', '));
  console.log('Create the super admin with: npm create superadmin <username> <password>');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
