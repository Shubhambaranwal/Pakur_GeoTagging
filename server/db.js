import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, 'data');
mkdirSync(dataDir, { recursive: true });

export const uploadsDir = join(here, 'uploads');
mkdirSync(uploadsDir, { recursive: true });

export const db = new DatabaseSync(join(dataDir, 'portal.db'));

// JWT secret: generated once and persisted so logins survive restarts.
const secretFile = join(dataDir, 'jwt-secret.txt');
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(48).toString('hex'));
export const JWT_SECRET = readFileSync(secretFile, 'utf8').trim();

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

db.exec(`
  CREATE TABLE IF NOT EXISTS road_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,          -- Road | Bridge | Culvert | Flyover
    scheme TEXT NOT NULL,            -- funding scheme
    block TEXT NOT NULL,
    length_km REAL NOT NULL DEFAULT 0,
    cost_lakh REAL NOT NULL DEFAULT 0,
    contractor TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Sanctioned',  -- Sanctioned -> Under Construction -> Completed
    progress INTEGER NOT NULL DEFAULT 0,        -- 0..100
    path TEXT NOT NULL,              -- JSON array of [lat, lng]; one point = bridge/culvert
    sanctioned_on TEXT,
    completed_on TEXT
  );
  CREATE TABLE IF NOT EXISTS officials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    official_id TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'BlockOfficer'
  );
  CREATE TABLE IF NOT EXISTS surveys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL REFERENCES road_assets(id) ON DELETE CASCADE,
    photo TEXT NOT NULL DEFAULT '',   -- file name inside uploads/
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    progress INTEGER,                 -- reported progress %, nullable
    by_official TEXT NOT NULL,
    by_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

// Migration: older databases lack the block column on officials.
const officialCols = db.prepare("PRAGMA table_info(officials)").all().map((c) => c.name);
if (!officialCols.includes('block')) db.exec("ALTER TABLE officials ADD COLUMN block TEXT NOT NULL DEFAULT ''");

const assetCount = db.prepare('SELECT COUNT(*) AS n FROM road_assets').get().n;
if (assetCount === 0) seedAssets();

seedOfficials();

function seedOfficials() {
  // The original single admin becomes the System Administrator — account management
  // only, no authority over project records.
  db.prepare("UPDATE officials SET role = 'Admin', display_name = 'System Administrator' WHERE official_id = 'PAK-ADMIN-001' AND role IN ('DistrictAdmin', 'DC')").run();

  const seeds = [
    ['PAK-ADMIN-001', 'System Administrator', 'Admin', ''],
    ['PAK-DC-001', 'District Collector, Pakur', 'DC', ''],
    ['PAK-RCD-001', 'Executive Engineer, RCD Pakur', 'RCD', ''],
    ['PAK-BLK-PAKUR', 'Block Officer, Pakur', 'BlockOfficer', 'Pakur'],
    ['PAK-BLK-HIRANPUR', 'Block Officer, Hiranpur', 'BlockOfficer', 'Hiranpur'],
    ['PAK-BLK-LITTIPARA', 'Block Officer, Littipara', 'BlockOfficer', 'Littipara'],
    ['PAK-BLK-AMRAPARA', 'Block Officer, Amrapara', 'BlockOfficer', 'Amrapara'],
    ['PAK-BLK-MAHESHPUR', 'Block Officer, Maheshpur', 'BlockOfficer', 'Maheshpur'],
    ['PAK-BLK-PAKURIA', 'Block Officer, Pakuria', 'BlockOfficer', 'Pakuria'],
    ['PAK-SUR-001', 'Field Surveyor, Pakur', 'Surveyor', 'Pakur']
  ];
  const exists = db.prepare('SELECT 1 FROM officials WHERE official_id = ?');
  const insert = db.prepare('INSERT INTO officials (official_id, display_name, password_hash, role, block) VALUES (?, ?, ?, ?, ?)');
  let added = 0;
  for (const [id, name, role, block] of seeds) {
    if (!exists.get(id)) { insert.run(id, name, hashPassword('Pakur@2026'), role, block); added++; }
  }
  if (added) console.log(`Seeded ${added} official account(s) with default password Pakur@2026 — change them.`);
}

function seedAssets() {
  const rows = [
    ['Pakur–Hiranpur Road Widening', 'Road', 'RCD State Plan', 'Pakur', 14.2, 2450, 'M/s Santhal Infra Pvt Ltd', 'Under Construction', 68, [[24.633, 87.849], [24.622, 87.812], [24.607, 87.762]], '2025-11-10', null],
    ['Pakur Bypass Flyover', 'Flyover', 'RCD State Plan', 'Pakur', 1.8, 5600, '', 'Sanctioned', 0, [[24.641, 87.860], [24.652, 87.842]], '2026-03-02', null],
    ['Sitapahari–Kalidaspur Rural Road', 'Road', 'PMGSY', 'Pakur', 6.5, 480, 'M/s Rajmahal Constructions', 'Completed', 100, [[24.655, 87.835], [24.676, 87.815]], '2025-08-18', '2026-05-20'],
    ['Bakshpur Culvert on Torai Nala', 'Culvert', 'REO', 'Pakur', 0.1, 38, 'M/s Bansloi Builders', 'Completed', 100, [[24.615, 87.868]], '2025-10-05', '2026-02-11'],
    ['Hiranpur–Bara Kanali Link Road', 'Road', 'PMGSY', 'Hiranpur', 8.4, 610, 'M/s Rajmahal Constructions', 'Under Construction', 45, [[24.605, 87.760], [24.612, 87.748], [24.618, 87.741]], '2025-12-01', null],
    ['Brahmani River Bridge, Hiranpur', 'Bridge', 'RCD State Plan', 'Hiranpur', 0.4, 1250, 'M/s Santhal Infra Pvt Ltd', 'Under Construction', 52, [[24.596, 87.752]], '2025-09-22', null],
    ['Littipara–Karmatanr Road Upgradation', 'Road', 'PMGSY', 'Littipara', 9.8, 720, 'M/s Damin Roadways', 'Completed', 100, [[24.518, 87.627], [24.526, 87.618], [24.531, 87.612]], '2025-06-14', '2026-04-08'],
    ['Dhanghara Ghat Culvert', 'Culvert', 'REO', 'Littipara', 0.1, 42, 'M/s Bansloi Builders', 'Under Construction', 80, [[24.507, 87.638]], '2026-01-19', null],
    ['Littipara–Amrapara Road', 'Road', 'DMFT', 'Littipara', 11.6, 980, '', 'Sanctioned', 0, [[24.516, 87.625], [24.470, 87.600], [24.430, 87.578]], '2026-04-27', null],
    ['Pachuwara Coal Road Strengthening', 'Road', 'DMFT', 'Amrapara', 7.2, 1450, 'M/s Damin Roadways', 'Under Construction', 30, [[24.428, 87.575], [24.417, 87.588]], '2026-02-09', null],
    ['Amrapara Chowk–Bazar Path', 'Road', '15th Finance Commission', 'Amrapara', 1.4, 95, 'GP Amrapara', 'Completed', 100, [[24.427, 87.573], [24.433, 87.569]], '2025-09-03', '2026-01-28'],
    ['Maheshpur–Pakur Road Recarpeting', 'Road', 'RCD State Plan', 'Maheshpur', 16.5, 1980, 'M/s Santhal Infra Pvt Ltd', 'Under Construction', 74, [[24.449, 87.790], [24.520, 87.815], [24.600, 87.835], [24.633, 87.849]], '2025-10-30', null],
    ['Bansloi River Bridge, Maheshpur', 'Bridge', 'RCD State Plan', 'Maheshpur', 0.6, 2200, '', 'Sanctioned', 0, [[24.442, 87.796]], '2026-05-12', null],
    ['Dumaria Panchayat Road', 'Road', '15th Finance Commission', 'Maheshpur', 2.3, 160, 'GP Dumaria', 'Completed', 100, [[24.459, 87.776], [24.465, 87.769]], '2025-07-21', '2025-12-15'],
    ['Pakuria–Maheshpur Link Road', 'Road', 'PMGSY', 'Pakuria', 10.2, 760, 'M/s Rajmahal Constructions', 'Under Construction', 58, [[24.325, 87.716], [24.380, 87.750], [24.443, 87.789]], '2025-11-25', null],
    ['Sitpahari Village Road', 'Road', 'REO', 'Pakuria', 3.6, 240, 'M/s Damin Roadways', 'Completed', 100, [[24.335, 87.704], [24.344, 87.698]], '2025-08-02', '2026-03-19'],
    ['Pakuria Nala Culvert', 'Culvert', 'REO', 'Pakuria', 0.1, 35, '', 'Sanctioned', 0, [[24.318, 87.725]], '2026-06-08', null],
    ['Torai River Bridge, Pakuria', 'Bridge', 'DMFT', 'Pakuria', 0.3, 980, 'M/s Bansloi Builders', 'Completed', 100, [[24.312, 87.731]], '2025-05-16', '2026-06-02']
  ];
  const insert = db.prepare('INSERT INTO road_assets (name, category, scheme, block, length_km, cost_lakh, contractor, status, progress, path, sanctioned_on, completed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const r of rows) insert.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], JSON.stringify(r[9]), r[10], r[11]);
  console.log(`Seeded ${rows.length} sample road assets`);
}
