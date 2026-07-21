import express from 'express';
import jwt from 'jsonwebtoken';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { db, JWT_SECRET, uploadsDir, verifyPassword, hashPassword } from './db.js';

const app = express();
const PORT = process.env.PORT || 5174;

app.use(express.json({ limit: '12mb' })); // survey photos arrive as base64
app.use('/uploads', express.static(uploadsDir));

const CATEGORIES = ['Road', 'Bridge', 'Culvert', 'Flyover'];
const SCHEMES = ['RCD State Plan', 'PMGSY', 'REO', 'DMFT', '15th Finance Commission'];
const BLOCKS = ['Pakur', 'Hiranpur', 'Littipara', 'Amrapara', 'Maheshpur', 'Pakuria'];
const STATUSES = ['Sanctioned', 'Under Construction', 'Completed'];
const ROLES = ['DC', 'RCD', 'BlockOfficer', 'Surveyor', 'Admin'];
// Admin has rank 0: account management only, zero authority over project records.
const RANK = { DC: 4, RCD: 3, BlockOfficer: 2, Surveyor: 1, Admin: 0 };
const MISSION = {
  directiveDate: '15 July 2026',
  directive: 'Geo-tag every road, bridge, culvert and flyover',
  blocks: 6,
  panchayats: 128
};

const toApi = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  scheme: row.scheme,
  block: row.block,
  lengthKm: row.length_km,
  costLakh: row.cost_lakh,
  contractor: row.contractor,
  status: row.status,
  progress: row.progress,
  path: JSON.parse(row.path),
  sanctionedOn: row.sanctioned_on,
  completedOn: row.completed_on
});

const surveyToApi = (row) => ({
  id: row.id,
  assetId: row.asset_id,
  assetName: row.asset_name,
  block: row.asset_block,
  photoUrl: row.photo ? `/uploads/${row.photo}` : null,
  lat: row.lat,
  lng: row.lng,
  note: row.note,
  progress: row.progress,
  byName: row.by_name,
  createdAt: row.created_at
});

function authenticate(req, res) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  try {
    req.official = jwt.verify(token, JWT_SECRET);
    return true;
  } catch {
    res.status(401).json({ error: 'Please sign in to perform this action.' });
    return false;
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!authenticate(req, res)) return;
    if (!roles.includes(req.official.role)) {
      const msg = req.official.role === 'Admin'
        ? 'System Administrators manage accounts only — project records cannot be changed from this role.'
        : req.official.role === 'DC'
          ? 'The District Collector role is oversight-only — project records are managed by the Executive Engineer and block officers.'
          : 'Your role does not permit this action.';
      return res.status(403).json({ error: msg });
    }
    next();
  };
}

// Account management is the System Administrator's duty alone. The DC oversees
// (view-only) and the RCD views their subordinates.
function requireAccountAdmin(req, res, next) {
  if (!authenticate(req, res)) return;
  if (req.official.role !== 'Admin') {
    return res.status(403).json({ error: 'Only the System Administrator can manage accounts. Other roles have view access only.' });
  }
  next();
}

// Block-scoped roles may only act inside their own block; the RCD acts district-wide.
const blockAllowed = (official, block) => official.role === 'RCD' || official.block === block;

const validPath = (path) => Array.isArray(path) && path.every((p) =>
  Array.isArray(p) && p.length === 2
  && Number.isFinite(p[0]) && p[0] >= 23.5 && p[0] <= 25.5
  && Number.isFinite(p[1]) && p[1] >= 86.5 && p[1] <= 88.8
);

// --- Auth ---
app.post('/api/auth/login', (req, res) => {
  const { officialId, password } = req.body ?? {};
  if (!officialId || !password) return res.status(400).json({ error: 'Official ID and password are required.' });
  const user = db.prepare('SELECT * FROM officials WHERE official_id = ?').get(officialId.trim());
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid Official ID or password.' });
  }
  const token = jwt.sign(
    { sub: user.official_id, name: user.display_name, role: user.role, block: user.block },
    JWT_SECRET, { expiresIn: '12h' }
  );
  res.json({ token, officialId: user.official_id, displayName: user.display_name, role: user.role, block: user.block });
});

// --- Officials (user management, DC only) ---
app.get('/api/officials', (req, res) => {
  if (!authenticate(req, res)) return;
  const role = req.official.role;
  if (role === 'Admin' || role === 'DC') {
    // Admin manages; DC oversees the full list (view-only).
    return res.json(db.prepare('SELECT id, official_id AS officialId, display_name AS displayName, role, block FROM officials ORDER BY id').all());
  }
  if (role === 'RCD') {
    // RCD sees only their subordinates: block officers and field surveyors.
    return res.json(db.prepare("SELECT id, official_id AS officialId, display_name AS displayName, role, block FROM officials WHERE role IN ('BlockOfficer', 'Surveyor') ORDER BY block, role").all());
  }
  res.status(403).json({ error: 'Your role does not have access to the account list.' });
});

app.post('/api/officials', requireAccountAdmin, (req, res) => {
  const { officialId, displayName, role, block = '', password } = req.body ?? {};
  if (!officialId?.trim() || !displayName?.trim()) return res.status(400).json({ error: 'Official ID and name are required.' });
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'Choose a valid role.' });
  if ((role === 'BlockOfficer' || role === 'Surveyor') && !BLOCKS.includes(block)) {
    return res.status(400).json({ error: 'Block officers and surveyors must be assigned a block.' });
  }
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (db.prepare('SELECT 1 FROM officials WHERE official_id = ?').get(officialId.trim())) {
    return res.status(409).json({ error: 'That Official ID already exists.' });
  }
  const assignedBlock = role === 'BlockOfficer' || role === 'Surveyor' ? block : '';
  const info = db.prepare('INSERT INTO officials (official_id, display_name, password_hash, role, block) VALUES (?, ?, ?, ?, ?)')
    .run(officialId.trim(), displayName.trim(), hashPassword(password), role, assignedBlock);
  res.status(201).json({ id: info.lastInsertRowid, officialId: officialId.trim(), displayName: displayName.trim(), role, block: assignedBlock });
});

// Officer posts are permanent: nobody can delete a DC, RCD or Block Officer
// account, and roles are fixed to the post. When the person changes, the Admin
// updates the name and resets the password — the post itself stays.
const PROTECTED_ROLES = ['DC', 'RCD', 'BlockOfficer'];

app.put('/api/officials/:id', requireAccountAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM officials WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  const { displayName, block, password, role } = req.body ?? {};

  if (role !== undefined && role !== target.role) {
    return res.status(400).json({ error: 'Roles are fixed to a post and cannot be changed. Create a new account for a different role.' });
  }

  const newName = displayName !== undefined ? String(displayName).trim() : target.display_name;
  if (!newName) return res.status(400).json({ error: 'Name cannot be empty.' });

  let newBlock = '';
  if (target.role === 'BlockOfficer' || target.role === 'Surveyor') {
    newBlock = block !== undefined ? block : target.block;
    if (!BLOCKS.includes(newBlock)) return res.status(400).json({ error: 'Block officers and surveyors must be assigned a valid block.' });
  }

  let newHash = target.password_hash;
  if (password) {
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    newHash = hashPassword(password);
  }

  db.prepare('UPDATE officials SET display_name = ?, block = ?, password_hash = ? WHERE id = ?')
    .run(newName, newBlock, newHash, target.id);
  res.json({ id: target.id, officialId: target.official_id, displayName: newName, role: target.role, block: newBlock });
});

app.delete('/api/officials/:id', requireAccountAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM officials WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  if (target.official_id === req.official.sub) return res.status(400).json({ error: 'You cannot delete your own account.' });
  if (PROTECTED_ROLES.includes(target.role)) {
    return res.status(403).json({ error: 'Officer posts (DC, RCD, Block Officers) are permanent and cannot be deleted. Edit the account details when the post holder changes.' });
  }
  db.prepare('DELETE FROM officials WHERE id = ?').run(target.id);
  res.json({ ok: true });
});

// --- Road assets ---
app.get('/api/assets', (req, res) => {
  const { block, category, scheme, status, search } = req.query;
  let sql = 'SELECT * FROM road_assets WHERE 1=1';
  const params = [];
  if (block && block !== 'all') { sql += ' AND block = ?'; params.push(block); }
  if (category && category !== 'all') { sql += ' AND category = ?'; params.push(category); }
  if (scheme && scheme !== 'all') { sql += ' AND scheme = ?'; params.push(scheme); }
  if (status && status !== 'all') { sql += ' AND status = ?'; params.push(status); }
  if (search) { sql += ' AND LOWER(name) LIKE ?'; params.push(`%${String(search).toLowerCase()}%`); }
  sql += ' ORDER BY block, name';
  res.json(db.prepare(sql).all(...params).map(toApi));
});

// Only the Executive Engineer sanctions projects (with fund details). Coordinates
// are optional here — the block officer fills the alignment later.
app.post('/api/assets', requireRole('RCD'), (req, res) => {
  const {
    name, category, scheme, block, contractor = '',
    lengthKm = 0, costLakh = 0, path = []
  } = req.body ?? {};
  if (!name?.trim()) return res.status(400).json({ error: 'Project name is required.' });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Choose a valid asset type.' });
  if (!SCHEMES.includes(scheme)) return res.status(400).json({ error: 'Choose a valid scheme.' });
  if (!BLOCKS.includes(block)) return res.status(400).json({ error: 'Choose a valid block.' });
  const len = Number(lengthKm); const cost = Number(costLakh);
  if (!Number.isFinite(len) || len < 0) return res.status(400).json({ error: 'Length must be a non-negative number of km.' });
  if (!Number.isFinite(cost) || cost < 0) return res.status(400).json({ error: 'Cost must be a non-negative amount in lakh.' });
  if (!validPath(path)) return res.status(400).json({ error: 'Coordinates must be valid and within the Pakur region.' });
  const today = new Date().toISOString().slice(0, 10);
  const info = db.prepare('INSERT INTO road_assets (name, category, scheme, block, length_km, cost_lakh, contractor, status, progress, path, sanctioned_on, completed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(name.trim(), category, scheme, block, len, cost, String(contractor).trim(), 'Sanctioned', 0, JSON.stringify(path), today, null);
  res.status(201).json(toApi(db.prepare('SELECT * FROM road_assets WHERE id = ?').get(info.lastInsertRowid)));
});

// Block officers complete the execution details of projects assigned to their
// block: contractor, measured length, alignment coordinates. Fund details
// (sanctioned cost) stay with the Executive Engineer.
app.put('/api/assets/:id/details', requireRole('RCD', 'BlockOfficer'), (req, res) => {
  const asset = db.prepare('SELECT * FROM road_assets WHERE id = ?').get(Number(req.params.id));
  if (!asset) return res.status(404).json({ error: 'Project not found.' });
  if (!blockAllowed(req.official, asset.block)) return res.status(403).json({ error: `You can only update projects in ${req.official.block} block.` });
  const { contractor, lengthKm, path, costLakh } = req.body ?? {};

  const newContractor = contractor !== undefined ? String(contractor).trim() : asset.contractor;
  let newLen = asset.length_km;
  if (lengthKm !== undefined && lengthKm !== '') {
    newLen = Number(lengthKm);
    if (!Number.isFinite(newLen) || newLen < 0) return res.status(400).json({ error: 'Length must be a non-negative number of km.' });
  }
  let newPath = asset.path;
  if (path !== undefined) {
    if (!validPath(path)) return res.status(400).json({ error: 'Coordinates must be valid and within the Pakur region.' });
    newPath = JSON.stringify(path);
  }
  let newCost = asset.cost_lakh;
  if (costLakh !== undefined && costLakh !== '') {
    if (req.official.role !== 'RCD') return res.status(403).json({ error: 'Fund details can only be changed by the Executive Engineer.' });
    newCost = Number(costLakh);
    if (!Number.isFinite(newCost) || newCost < 0) return res.status(400).json({ error: 'Cost must be a non-negative amount in lakh.' });
  }

  db.prepare('UPDATE road_assets SET contractor = ?, length_km = ?, path = ?, cost_lakh = ? WHERE id = ?')
    .run(newContractor, newLen, newPath, newCost, asset.id);
  res.json(toApi(db.prepare('SELECT * FROM road_assets WHERE id = ?').get(asset.id)));
});

app.put('/api/assets/:id/status', requireRole('RCD', 'BlockOfficer'), (req, res) => {
  const asset = db.prepare('SELECT * FROM road_assets WHERE id = ?').get(Number(req.params.id));
  if (!asset) return res.status(404).json({ error: 'Project not found.' });
  if (!blockAllowed(req.official, asset.block)) return res.status(403).json({ error: `You can only update projects in ${req.official.block} block.` });
  const { status = asset.status, progress = asset.progress } = req.body ?? {};
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const prog = Math.round(Number(progress));
  if (!Number.isFinite(prog) || prog < 0 || prog > 100) return res.status(400).json({ error: 'Progress must be between 0 and 100.' });
  const finalProg = status === 'Completed' ? 100 : status === 'Sanctioned' ? 0 : prog;
  const completedOn = status === 'Completed' ? (asset.completed_on ?? new Date().toISOString().slice(0, 10)) : null;
  db.prepare('UPDATE road_assets SET status = ?, progress = ?, completed_on = ? WHERE id = ?').run(status, finalProg, completedOn, asset.id);
  res.json(toApi(db.prepare('SELECT * FROM road_assets WHERE id = ?').get(asset.id)));
});

app.delete('/api/assets/:id', requireRole('RCD'), (req, res) => {
  const asset = db.prepare('SELECT * FROM road_assets WHERE id = ?').get(Number(req.params.id));
  if (!asset) return res.status(404).json({ error: 'Project not found.' });
  db.prepare('DELETE FROM road_assets WHERE id = ?').run(asset.id);
  res.json({ ok: true });
});

// --- Field surveys (geo-tagged photo reports) ---
const SURVEY_JOIN = `
  SELECT s.*, a.name AS asset_name, a.block AS asset_block
  FROM surveys s JOIN road_assets a ON a.id = s.asset_id
`;

app.get('/api/assets/:id/surveys', (req, res) => {
  res.json(db.prepare(`${SURVEY_JOIN} WHERE s.asset_id = ? ORDER BY s.created_at DESC`).all(Number(req.params.id)).map(surveyToApi));
});

app.get('/api/surveys/recent', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 48);
  res.json(db.prepare(`${SURVEY_JOIN} WHERE s.photo != '' ORDER BY s.created_at DESC LIMIT ?`).all(limit).map(surveyToApi));
});

app.post('/api/assets/:id/surveys', requireRole('Surveyor', 'BlockOfficer', 'RCD'), (req, res) => {
  const asset = db.prepare('SELECT * FROM road_assets WHERE id = ?').get(Number(req.params.id));
  if (!asset) return res.status(404).json({ error: 'Project not found.' });
  if (!blockAllowed(req.official, asset.block)) {
    return res.status(403).json({ error: `You can only survey projects in ${req.official.block} block.` });
  }
  const { photo, lat, lng, note = '', progress } = req.body ?? {};
  const la = Number(lat); const ln = Number(lng);
  if (!Number.isFinite(la) || la < 23.5 || la > 25.5 || !Number.isFinite(ln) || ln < 86.5 || ln > 88.8) {
    return res.status(400).json({ error: 'GPS location must be captured within the Pakur region.' });
  }
  let fileName = '';
  if (photo) {
    const match = /^data:image\/(png|jpe?g|webp);base64,(.+)$/s.exec(photo);
    if (!match) return res.status(400).json({ error: 'Photo must be a PNG, JPEG or WebP image.' });
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 8 * 1024 * 1024) return res.status(400).json({ error: 'Photo must be under 8 MB.' });
    fileName = `asset${asset.id}-${Date.now()}.${ext}`;
    writeFileSync(join(uploadsDir, fileName), buffer);
  }
  let prog = null;
  if (progress !== undefined && progress !== null && progress !== '') {
    prog = Math.round(Number(progress));
    if (!Number.isFinite(prog) || prog < 0 || prog > 100) return res.status(400).json({ error: 'Progress must be between 0 and 100.' });
  }
  const createdAt = new Date().toISOString();
  const info = db.prepare('INSERT INTO surveys (asset_id, photo, lat, lng, note, progress, by_official, by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(asset.id, fileName, la, ln, String(note).trim(), prog, req.official.sub, req.official.name, createdAt);
  // A field report moves the recorded progress forward, but never changes official status
  // to Completed — that remains an officer's decision.
  if (prog !== null && asset.status !== 'Completed' && prog > asset.progress) {
    const status = asset.status === 'Sanctioned' ? 'Under Construction' : asset.status;
    db.prepare('UPDATE road_assets SET progress = ?, status = ? WHERE id = ?').run(Math.min(prog, 99), status, asset.id);
  }
  res.status(201).json(surveyToApi(db.prepare(`${SURVEY_JOIN} WHERE s.id = ?`).get(info.lastInsertRowid)));
});

// --- Stats (computed live from the database) ---
app.get('/api/stats', (_req, res) => {
  const t = db.prepare(`
    SELECT COUNT(*) AS projects,
      ROUND(SUM(length_km), 1) AS km,
      ROUND(SUM(CASE WHEN status = 'Completed' THEN length_km ELSE 0 END), 1) AS completedKm,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN status = 'Under Construction' THEN 1 ELSE 0 END) AS underConstruction,
      SUM(CASE WHEN status = 'Sanctioned' THEN 1 ELSE 0 END) AS sanctioned,
      ROUND(SUM(cost_lakh) / 100.0, 1) AS costCr
    FROM road_assets
  `).get();
  const byBlock = db.prepare(`
    SELECT block,
      COUNT(*) AS projects,
      ROUND(SUM(length_km), 1) AS km,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
      ROUND(SUM(CASE WHEN status = 'Completed' THEN length_km ELSE 0 END), 1) AS completedKm
    FROM road_assets GROUP BY block ORDER BY km DESC
  `).all();
  const surveyCount = db.prepare('SELECT COUNT(*) AS n FROM surveys').get().n;
  res.json({ ...MISSION, ...t, surveyCount, byBlock });
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`Pakur Road Geo-Tagging API running at http://localhost:${PORT}`));
