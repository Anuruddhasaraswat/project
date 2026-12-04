import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { recommendCrops } from './server/cropService.ts';
import { getModelStatusInfo, predictLeafDisease } from './server/diseaseService.ts';
import { fetchWeatherForLocation } from './server/weatherService.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET =
  process.env.JWT_SECRET_KEY && process.env.JWT_SECRET_KEY.trim().length > 0
    ? process.env.JWT_SECRET_KEY.trim()
    : 'agrivision-ai-local-dev-secret-key';
const JWT_EXPIRE_MINUTES = Number(process.env.JWT_EXPIRE_MINUTES || 1440);

interface UserDoc {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  farm_name: string;
  language: 'en' | 'hi';
  created_at: string;
}

interface OwnedDoc {
  id: string;
  owner_id: string;
  created_at: string;
  updated_at?: string;
  [key: string]: unknown;
}

interface AuthenticatedRequest extends Request {
  currentUser?: UserDoc & { _token_jti: string };
}

// In-memory store replacing MongoDB (data resets on container restart)
const users = new Map<string, UserDoc>();
const revokedTokens = new Set<string>();
const collections: Record<string, OwnedDoc[]> = {
  farms: [],
  fields: [],
  crops: [],
  disease_scans: [],
  activities: [],
  expenses: [],
  sales: [],
};

function newId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function nowIso(): string {
  return new Date().toISOString();
}

function toUserPublic(u: UserDoc) {
  return {
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    farm_name: u.farm_name,
    language: u.language,
    created_at: u.created_at,
  };
}

function createAccessToken(userId: string, email: string): { token: string; jti: string } {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: userId, email, jti }, JWT_SECRET, {
    expiresIn: `${JWT_EXPIRE_MINUTES}m`,
  });
  return { token, jti };
}

function listOwned(collection: string, ownerId: string): OwnedDoc[] {
  return (collections[collection] ?? [])
    .filter((d) => d.owner_id === ownerId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function findOwned(collection: string, id: string, ownerId: string): OwnedDoc | undefined {
  return (collections[collection] ?? []).find((d) => d.id === id && d.owner_id === ownerId);
}

function createOwned(collection: string, ownerId: string, data: Record<string, unknown>): OwnedDoc {
  const doc: OwnedDoc = {
    ...data,
    id: newId(),
    owner_id: ownerId,
    created_at: nowIso(),
  };
  collections[collection].push(doc);
  return doc;
}

function updateOwned(
  collection: string,
  id: string,
  ownerId: string,
  updates: Record<string, unknown>,
): OwnedDoc | null {
  const doc = findOwned(collection, id, ownerId);
  if (!doc) return null;
  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined && v !== null) {
      doc[k] = v;
    }
  }
  doc.updated_at = nowIso();
  return doc;
}

function deleteOwned(collection: string, id: string, ownerId: string): boolean {
  const list = collections[collection];
  const idx = list.findIndex((d) => d.id === id && d.owner_id === ownerId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  return true;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string; jti?: string };
    if (!payload.sub || !payload.jti || revokedTokens.has(payload.jti)) {
      res.status(401).json({ detail: 'Invalid or expired token.' });
      return;
    }
    const user = users.get(payload.sub);
    if (!user) {
      res.status(401).json({ detail: 'User account not found.' });
      return;
    }
    req.currentUser = { ...user, _token_jti: payload.jti };
    next();
  } catch {
    res.status(401).json({ detail: 'Invalid or expired token.' });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const app = express();
app.use(express.json({ limit: '5mb' }));

// ---------------------------------------------------------------------------
// Health Check
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'AgriVision-AI',
    mongodb_configured: false,
    timestamp: nowIso(),
  });
});

// ---------------------------------------------------------------------------
// Authentication Routes
// ---------------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, farm_name, language } = req.body ?? {};
  const emailNorm = String(email ?? '').trim().toLowerCase();
  const fullNameClean = String(full_name ?? '').trim();
  const farmNameClean = String(farm_name ?? '').trim();
  const passStr = String(password ?? '');

  if (fullNameClean.length < 2 || farmNameClean.length < 2 || !emailNorm.includes('@')) {
    res.status(400).json({ detail: 'Please provide a valid full name, farm name, and email.' });
    return;
  }
  if (passStr.length < 8) {
    res.status(400).json({ detail: 'Password must be at least 8 characters.' });
    return;
  }
  for (const existing of users.values()) {
    if (existing.email === emailNorm) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }
  }

  const now = nowIso();
  const userId = newId();
  const user: UserDoc = {
    id: userId,
    full_name: fullNameClean,
    email: emailNorm,
    password_hash: await bcrypt.hash(passStr, 10),
    farm_name: farmNameClean,
    language: language === 'hi' ? 'hi' : 'en',
    created_at: now,
  };
  users.set(userId, user);

  // Create starter farm and field scoped to this farmer
  const starterFarm = createOwned('farms', userId, {
    name: farmNameClean,
    location: 'Primary Estate',
    total_acres: 10.0,
  });
  createOwned('fields', userId, {
    farm_id: starterFarm.id,
    name: 'Main Plot',
    acreage: 5.0,
    soil_type: 'Alluvial Loam',
    ph: 6.6,
  });

  const { token } = createAccessToken(userId, emailNorm);
  res.status(201).json({
    access_token: token,
    token_type: 'bearer',
    user: toUserPublic(user),
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const emailNorm = String(email ?? '').trim().toLowerCase();
  const passStr = String(password ?? '');

  let found: UserDoc | undefined;
  for (const u of users.values()) {
    if (u.email === emailNorm) {
      found = u;
      break;
    }
  }
  if (!found || !(await bcrypt.compare(passStr, found.password_hash))) {
    res.status(401).json({ detail: 'Invalid email or password.' });
    return;
  }

  const { token } = createAccessToken(found.id, emailNorm);
  res.json({
    access_token: token,
    token_type: 'bearer',
    user: toUserPublic(found),
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.currentUser?._token_jti) {
    revokedTokens.add(req.currentUser._token_jti);
  }
  res.json({ message: 'Successfully logged out.' });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(toUserPublic(req.currentUser!));
});

app.patch('/api/auth/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
  const lang = req.body?.language;
  if (lang !== 'en' && lang !== 'hi') {
    res.status(400).json({ detail: 'Language must be "en" or "hi".' });
    return;
  }
  const user = users.get(req.currentUser!.id);
  if (!user) {
    res.status(404).json({ detail: 'User not found.' });
    return;
  }
  user.language = lang;
  res.json(toUserPublic(user));
});

// ---------------------------------------------------------------------------
// Farms, Fields, Crops
// ---------------------------------------------------------------------------
app.get('/api/farms', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('farms', req.currentUser!.id) });
});

app.post('/api/farms', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, location, total_acres } = req.body ?? {};
  res.status(201).json(
    createOwned('farms', req.currentUser!.id, {
      name: String(name ?? '').trim(),
      location: String(location ?? '').trim(),
      total_acres: Number(total_acres ?? 1),
    }),
  );
});

app.patch('/api/farms/:farm_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const updated = updateOwned('farms', String(req.params.farm_id), req.currentUser!.id, req.body ?? {});
  if (!updated) {
    res.status(404).json({ detail: 'Farm not found or does not belong to your account.' });
    return;
  }
  res.json(updated);
});

app.delete('/api/farms/:farm_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('farms', String(req.params.farm_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Farm not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.farm_id) });
});

app.get('/api/fields', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('fields', req.currentUser!.id) });
});

app.post('/api/fields', requireAuth, (req: AuthenticatedRequest, res) => {
  const { farm_id, name, acreage, soil_type, ph } = req.body ?? {};
  if (!findOwned('farms', String(farm_id ?? ''), req.currentUser!.id)) {
    res.status(404).json({ detail: 'Farm not found or does not belong to your account.' });
    return;
  }
  res.status(201).json(
    createOwned('fields', req.currentUser!.id, {
      farm_id: String(farm_id),
      name: String(name ?? '').trim(),
      acreage: Number(acreage ?? 1),
      soil_type: String(soil_type ?? '').trim(),
      ph: Number(ph ?? 6.5),
    }),
  );
});

app.patch('/api/fields/:field_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const updated = updateOwned('fields', String(req.params.field_id), req.currentUser!.id, req.body ?? {});
  if (!updated) {
    res.status(404).json({ detail: 'Field not found or does not belong to your account.' });
    return;
  }
  res.json(updated);
});

app.delete('/api/fields/:field_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('fields', String(req.params.field_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Field not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.field_id) });
});

app.get('/api/crops', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('crops', req.currentUser!.id) });
});

app.post('/api/crops', requireAuth, (req: AuthenticatedRequest, res) => {
  const { field_id, name, variety, planting_date, expected_harvest_date, actual_harvest_date, status } =
    req.body ?? {};
  if (!findOwned('fields', String(field_id ?? ''), req.currentUser!.id)) {
    res.status(404).json({ detail: 'Field not found or does not belong to your account.' });
    return;
  }
  res.status(201).json(
    createOwned('crops', req.currentUser!.id, {
      field_id: String(field_id),
      name: String(name ?? '').trim(),
      variety: String(variety ?? 'Standard').trim(),
      planting_date: String(planting_date ?? ''),
      expected_harvest_date: expected_harvest_date ?? null,
      actual_harvest_date: actual_harvest_date ?? null,
      status: status || 'growing',
    }),
  );
});

app.patch('/api/crops/:crop_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const updated = updateOwned('crops', String(req.params.crop_id), req.currentUser!.id, req.body ?? {});
  if (!updated) {
    res.status(404).json({ detail: 'Crop not found or does not belong to your account.' });
    return;
  }
  res.json(updated);
});

app.delete('/api/crops/:crop_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('crops', String(req.params.crop_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Crop not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.crop_id) });
});

// ---------------------------------------------------------------------------
// Disease Scans
// ---------------------------------------------------------------------------
app.get('/api/disease-scans/model-status', (_req, res) => {
  res.json(getModelStatusInfo());
});

app.post('/predict', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ detail: 'Please upload a leaf image file.' });
    return;
  }
  try {
    const result = predictLeafDisease(req.file.buffer, req.file.mimetype, undefined, req.file.originalname);
    res.json(result);
  } catch (err) {
    res.status(400).json({ detail: err instanceof Error ? err.message : 'Disease prediction failed.' });
  }
});

app.post('/api/disease-scans/predict', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ detail: 'Please upload a leaf image file.' });
    return;
  }
  const cropName = String(req.body?.crop_name ?? 'Tomato').trim() || 'Unknown';
  const fieldName = String(req.body?.field_name ?? 'Primary Field').trim() || 'Primary Field';
  try {
    const prediction = predictLeafDisease(
      req.file.buffer,
      req.file.mimetype,
      cropName,
      req.file.originalname,
    );
    const saved = createOwned('disease_scans', req.currentUser!.id, {
      crop_name: cropName,
      field_name: fieldName,
      image_filename: req.file.originalname || 'leaf.jpg',
      ...prediction,
    });
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ detail: err instanceof Error ? err.message : 'Disease prediction failed.' });
  }
});

app.get('/api/disease-scans', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('disease_scans', req.currentUser!.id) });
});

app.post('/api/disease-scans', requireAuth, (req: AuthenticatedRequest, res) => {
  const { field_id } = req.body ?? {};
  if (!findOwned('fields', String(field_id ?? ''), req.currentUser!.id)) {
    res.status(404).json({ detail: 'Field not found or does not belong to your account.' });
    return;
  }
  res.status(201).json(createOwned('disease_scans', req.currentUser!.id, req.body ?? {}));
});

// ---------------------------------------------------------------------------
// Activities (Crop Diary)
// ---------------------------------------------------------------------------
app.get('/api/activities', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('activities', req.currentUser!.id) });
});

app.post('/api/activities', requireAuth, (req: AuthenticatedRequest, res) => {
  const { field_id, crop_id } = req.body ?? {};
  if (!findOwned('fields', String(field_id ?? ''), req.currentUser!.id)) {
    res.status(404).json({ detail: 'Field not found or does not belong to your account.' });
    return;
  }
  if (crop_id && !findOwned('crops', String(crop_id), req.currentUser!.id)) {
    res.status(404).json({ detail: 'Crop not found or does not belong to your account.' });
    return;
  }
  res.status(201).json(createOwned('activities', req.currentUser!.id, req.body ?? {}));
});

app.delete('/api/activities/:activity_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('activities', String(req.params.activity_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Activity not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.activity_id) });
});

// ---------------------------------------------------------------------------
// Financial Management
// ---------------------------------------------------------------------------
app.get('/api/expenses', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('expenses', req.currentUser!.id) });
});

app.post('/api/expenses', requireAuth, (req: AuthenticatedRequest, res) => {
  const { crop_name, category, amount, date, description } = req.body ?? {};
  res.status(201).json(
    createOwned('expenses', req.currentUser!.id, {
      crop_name: String(crop_name ?? 'General Farm').trim(),
      category: category || 'other',
      amount: Math.round(Number(amount ?? 0) * 100) / 100,
      date: String(date ?? ''),
      description: String(description ?? '').trim(),
    }),
  );
});

app.delete('/api/expenses/:expense_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('expenses', String(req.params.expense_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Expense not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.expense_id) });
});

app.get('/api/sales', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ items: listOwned('sales', req.currentUser!.id) });
});

app.post('/api/sales', requireAuth, (req: AuthenticatedRequest, res) => {
  const { crop_name, harvested_qty_kg, sold_qty_kg, price_per_kg, date, notes } = req.body ?? {};
  const harvested = Number(harvested_qty_kg ?? 0);
  const sold = Number(sold_qty_kg ?? 0);
  const price = Number(price_per_kg ?? 0);
  if (sold > harvested) {
    res.status(400).json({ detail: 'Sold quantity cannot exceed harvested quantity.' });
    return;
  }
  res.status(201).json(
    createOwned('sales', req.currentUser!.id, {
      crop_name: String(crop_name ?? '').trim(),
      harvested_qty_kg: harvested,
      sold_qty_kg: sold,
      price_per_kg: price,
      total_revenue: Math.round(sold * price * 100) / 100,
      date: String(date ?? ''),
      notes: String(notes ?? ''),
    }),
  );
});

app.delete('/api/sales/:sale_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const ok = deleteOwned('sales', String(req.params.sale_id), req.currentUser!.id);
  if (!ok) {
    res.status(404).json({ detail: 'Sale not found or does not belong to your account.' });
    return;
  }
  res.json({ deleted: String(req.params.sale_id) });
});

app.get('/api/finance/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const cropParam = typeof req.query.crop === 'string' ? req.query.crop.trim() : '';
  const startDate = typeof req.query.start_date === 'string' ? req.query.start_date : '';
  const endDate = typeof req.query.end_date === 'string' ? req.query.end_date : '';

  const allExpenses = listOwned('expenses', req.currentUser!.id);
  const allSales = listOwned('sales', req.currentUser!.id);
  const cropNorm = cropParam && cropParam.toLowerCase() !== 'all' ? cropParam.toLowerCase() : null;

  const matches = (rec: OwnedDoc) => {
    const cName = String(rec.crop_name ?? '').trim().toLowerCase();
    if (cropNorm && cName !== cropNorm) return false;
    const recDate = String(rec.date ?? '');
    if (startDate && recDate < startDate) return false;
    if (endDate && recDate > endDate) return false;
    return true;
  };

  const expenses = allExpenses.filter(matches);
  const sales = allSales.filter(matches);

  const totalExpenses = Math.round(expenses.reduce((sum, e) => sum + Number(e.amount ?? 0), 0) * 100) / 100;
  const totalRevenue =
    Math.round(sales.reduce((sum, s) => sum + Number(s.total_revenue ?? s.amount ?? 0), 0) * 100) / 100;
  const netProfit = Math.round((totalRevenue - totalExpenses) * 100) / 100;
  const roiPct = totalExpenses > 0 ? Math.round((netProfit / totalExpenses) * 10000) / 100 : null;

  const categoryTotals = new Map<string, number>();
  const cropStats = new Map<
    string,
    {
      crop: string;
      expenses: number;
      revenue: number;
      harvested_qty_kg: number;
      sold_qty_kg: number;
    }
  >();

  for (const e of expenses) {
    const cat = String(e.category ?? 'other');
    const amt = Number(e.amount ?? 0);
    categoryTotals.set(cat, Math.round(((categoryTotals.get(cat) ?? 0) + amt) * 100) / 100);

    const cName = String(e.crop_name ?? 'General Farm');
    const stat = cropStats.get(cName) ?? {
      crop: cName,
      expenses: 0,
      revenue: 0,
      harvested_qty_kg: 0,
      sold_qty_kg: 0,
    };
    stat.expenses = Math.round((stat.expenses + amt) * 100) / 100;
    cropStats.set(cName, stat);
  }

  for (const s of sales) {
    const cName = String(s.crop_name ?? 'General Farm');
    const rev = Number(s.total_revenue ?? s.amount ?? 0);
    const stat = cropStats.get(cName) ?? {
      crop: cName,
      expenses: 0,
      revenue: 0,
      harvested_qty_kg: 0,
      sold_qty_kg: 0,
    };
    stat.revenue = Math.round((stat.revenue + rev) * 100) / 100;
    stat.harvested_qty_kg = Math.round((stat.harvested_qty_kg + Number(s.harvested_qty_kg ?? 0)) * 100) / 100;
    stat.sold_qty_kg = Math.round((stat.sold_qty_kg + Number(s.sold_qty_kg ?? 0)) * 100) / 100;
    cropStats.set(cName, stat);
  }

  const cropWise = Array.from(cropStats.values())
    .map((item) => {
      const profit = Math.round((item.revenue - item.expenses) * 100) / 100;
      const cRoi = item.expenses > 0 ? Math.round((profit / item.expenses) * 10000) / 100 : null;
      return { ...item, profit_loss: profit, roi_pct: cRoi };
    })
    .sort((a, b) => b.profit_loss - a.profit_loss);

  const availableCrops = Array.from(
    new Set([
      ...allExpenses.map((e) => String(e.crop_name ?? 'General Farm')),
      ...allSales.map((s) => String(s.crop_name ?? 'General Farm')),
    ]),
  ).sort();

  res.json({
    total_revenue: totalRevenue,
    total_expenses: totalExpenses,
    net_profit: netProfit,
    roi_pct: roiPct,
    by_category: Array.from(categoryTotals.entries()).map(([category, amount]) => ({ category, amount })),
    crop_wise: cropWise,
    expenses,
    sales,
    available_crops: availableCrops,
  });
});

// ---------------------------------------------------------------------------
// Weather Monitoring
// ---------------------------------------------------------------------------
app.get('/api/weather', async (req, res) => {
  const location = typeof req.query.location === 'string' && req.query.location.trim()
    ? req.query.location
    : 'Pune,IN';
  try {
    const data = await fetchWeatherForLocation(location);
    res.json(data);
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode) || 502
        : 502;
    res.status(statusCode).json({ detail: err instanceof Error ? err.message : 'Weather lookup failed.' });
  }
});

// ---------------------------------------------------------------------------
// Crop Recommendation
// ---------------------------------------------------------------------------
app.post('/api/crop-recommendation/predict', (req, res) => {
  const body = req.body ?? {};
  try {
    const result = recommendCrops({
      nitrogen: Number(body.nitrogen ?? 80),
      phosphorus: Number(body.phosphorus ?? 40),
      potassium: Number(body.potassium ?? 40),
      temperature: Number(body.temperature ?? 25),
      humidity: Number(body.humidity ?? 70),
      ph: Number(body.ph ?? 6.5),
      rainfall: Number(body.rainfall ?? 120),
      season: body.season,
      water_availability: body.water_availability,
      region: body.region,
      area_acres: Number(body.area_acres ?? 1),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ detail: err instanceof Error ? err.message : 'Crop recommendation failed.' });
  }
});

// ---------------------------------------------------------------------------
// Frontend Serving (Vite middleware in dev, static frontend/dist in prod)
// ---------------------------------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'frontend', 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'frontend', 'vite.config.ts'),
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriVision AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AgriVision AI server:', err);
  process.exit(1);
});
