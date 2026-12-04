import fs from 'node:fs';
import path from 'node:path';

export interface CropProfile {
  seasons: string[];
  water: 'Low' | 'Moderate' | 'High';
  ph: [number, number];
  yield_qtl: number;
  cost: number;
  price: number;
}

const CROP_PROFILES: Record<string, CropProfile> = {
  rice: { seasons: ['Kharif'], water: 'High', ph: [5.0, 7.5], yield_qtl: 22.0, cost: 18500, price: 2300 },
  maize: { seasons: ['Kharif', 'Rabi'], water: 'Moderate', ph: [5.5, 7.5], yield_qtl: 20.0, cost: 14000, price: 2100 },
  chickpea: { seasons: ['Rabi'], water: 'Low', ph: [6.0, 8.5], yield_qtl: 8.0, cost: 11000, price: 5400 },
  kidneybeans: { seasons: ['Kharif', 'Rabi'], water: 'Moderate', ph: [5.5, 6.5], yield_qtl: 7.5, cost: 13500, price: 6800 },
  pigeonpeas: { seasons: ['Kharif'], water: 'Low', ph: [5.0, 7.5], yield_qtl: 7.0, cost: 11500, price: 7000 },
  mothbeans: { seasons: ['Kharif', 'Zaid'], water: 'Low', ph: [5.0, 8.5], yield_qtl: 4.5, cost: 8000, price: 6200 },
  mungbean: { seasons: ['Kharif', 'Zaid'], water: 'Low', ph: [6.0, 7.5], yield_qtl: 5.0, cost: 9000, price: 7800 },
  blackgram: { seasons: ['Kharif', 'Zaid'], water: 'Low', ph: [6.2, 7.8], yield_qtl: 5.2, cost: 9200, price: 7200 },
  lentil: { seasons: ['Rabi'], water: 'Low', ph: [6.0, 7.8], yield_qtl: 6.0, cost: 9800, price: 6400 },
  pomegranate: { seasons: ['Perennial', 'Rabi'], water: 'Moderate', ph: [5.5, 7.5], yield_qtl: 40.0, cost: 45000, price: 4500 },
  banana: { seasons: ['Perennial', 'Kharif'], water: 'High', ph: [5.5, 7.0], yield_qtl: 180.0, cost: 55000, price: 1200 },
  mango: { seasons: ['Perennial', 'Zaid'], water: 'Moderate', ph: [5.0, 7.2], yield_qtl: 35.0, cost: 28000, price: 3800 },
  grapes: { seasons: ['Perennial', 'Rabi'], water: 'Moderate', ph: [5.5, 6.8], yield_qtl: 80.0, cost: 75000, price: 3200 },
  watermelon: { seasons: ['Zaid'], water: 'Moderate', ph: [6.0, 7.0], yield_qtl: 110.0, cost: 22000, price: 900 },
  muskmelon: { seasons: ['Zaid'], water: 'Moderate', ph: [6.0, 7.0], yield_qtl: 70.0, cost: 20000, price: 1400 },
  apple: { seasons: ['Perennial', 'Rabi'], water: 'Moderate', ph: [5.5, 6.8], yield_qtl: 45.0, cost: 48000, price: 4200 },
  orange: { seasons: ['Perennial', 'Rabi'], water: 'Moderate', ph: [5.5, 7.8], yield_qtl: 50.0, cost: 32000, price: 2600 },
  papaya: { seasons: ['Perennial', 'Kharif'], water: 'High', ph: [6.0, 7.2], yield_qtl: 160.0, cost: 42000, price: 1100 },
  coconut: { seasons: ['Perennial'], water: 'High', ph: [5.2, 6.8], yield_qtl: 45.0, cost: 26000, price: 2800 },
  cotton: { seasons: ['Kharif'], water: 'Moderate', ph: [6.0, 8.0], yield_qtl: 9.5, cost: 19000, price: 6600 },
  jute: { seasons: ['Kharif'], water: 'High', ph: [6.0, 7.5], yield_qtl: 12.0, cost: 15000, price: 4800 },
  coffee: { seasons: ['Perennial'], water: 'High', ph: [6.0, 7.5], yield_qtl: 5.5, cost: 32000, price: 14500 },
};

const WATER_RANK: Record<string, number> = { Low: 1, Moderate: 2, High: 3 };

const REGION_FAVORED_CROPS: Record<string, Set<string>> = {
  'Indo-Gangetic Plains': new Set(['rice', 'maize', 'chickpea', 'lentil', 'mungbean', 'mango', 'banana', 'papaya', 'watermelon', 'muskmelon']),
  'Central Plateau & Hills': new Set(['chickpea', 'pigeonpeas', 'cotton', 'maize', 'mungbean', 'blackgram', 'lentil', 'orange', 'pomegranate']),
  'Western Dry & Arid': new Set(['mothbeans', 'chickpea', 'mungbean', 'pigeonpeas', 'cotton', 'pomegranate', 'watermelon', 'muskmelon']),
  'Southern Peninsular': new Set(['rice', 'maize', 'cotton', 'coconut', 'banana', 'coffee', 'mango', 'papaya', 'pomegranate', 'blackgram']),
  'Coastal & Deltaic': new Set(['rice', 'coconut', 'jute', 'banana', 'papaya', 'blackgram', 'mungbean']),
};

interface CropSample {
  features: [number, number, number, number, number, number, number];
  label: string;
}

interface DatasetStats {
  samples: CropSample[];
  means: number[];
  stds: number[];
  classes: string[];
}

let cachedDataset: DatasetStats | null = null;

function loadDataset(): DatasetStats {
  if (cachedDataset) return cachedDataset;

  const csvPath = path.resolve(process.cwd(), 'datasets', 'crop_recommendation.csv');
  const samples: CropSample[] = [];

  if (fs.existsSync(csvPath)) {
    const raw = fs.readFileSync(csvPath, 'utf-8');
    const lines = raw.split(/\r?\n/).slice(1);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(',');
      if (parts.length < 8) continue;
      const nums = parts.slice(0, 7).map(Number);
      if (nums.some((n) => Number.isNaN(n))) continue;
      const label = parts[7].trim().toLowerCase();
      samples.push({
        features: [nums[0], nums[1], nums[2], nums[3], nums[4], nums[5], nums[6]],
        label,
      });
    }
  }

  const dim = 7;
  const means = new Array<number>(dim).fill(0);
  const stds = new Array<number>(dim).fill(1);

  if (samples.length > 0) {
    for (const s of samples) {
      for (let i = 0; i < dim; i++) means[i] += s.features[i];
    }
    for (let i = 0; i < dim; i++) means[i] /= samples.length;

    const variances = new Array<number>(dim).fill(0);
    for (const s of samples) {
      for (let i = 0; i < dim; i++) {
        const diff = s.features[i] - means[i];
        variances[i] += diff * diff;
      }
    }
    for (let i = 0; i < dim; i++) {
      stds[i] = Math.sqrt(variances[i] / samples.length) || 1;
    }
  }

  const classes = Array.from(new Set(samples.map((s) => s.label))).sort();
  cachedDataset = { samples, means, stds, classes };
  return cachedDataset;
}

function titleCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function predictProbabilities(input: [number, number, number, number, number, number, number]): Map<string, number> {
  const { samples, means, stds, classes } = loadDataset();
  const scores = new Map<string, number>();

  if (samples.length === 0) {
    const keys = Object.keys(CROP_PROFILES);
    for (const k of keys) scores.set(k, 1 / keys.length);
    return scores;
  }

  const normInput = input.map((v, i) => (v - means[i]) / stds[i]);

  // Compute squared Euclidean distances in standardized feature space
  const dists = samples.map((s) => {
    let d2 = 0;
    for (let i = 0; i < 7; i++) {
      const diff = (s.features[i] - means[i]) / stds[i] - normInput[i];
      d2 += diff * diff;
    }
    return { label: s.label, dist: Math.sqrt(d2) };
  });

  dists.sort((a, b) => a.dist - b.dist);

  // Distance-weighted k-NN across top 25 neighbors + Gaussian kernel smoothing
  const k = Math.min(25, dists.length);
  const weightSum = new Map<string, number>();
  for (const c of classes) weightSum.set(c, 0);

  let totalWeight = 0;
  for (let i = 0; i < k; i++) {
    const item = dists[i];
    const w = Math.exp(-item.dist * 1.15) + 1 / (item.dist + 0.35);
    weightSum.set(item.label, (weightSum.get(item.label) ?? 0) + w);
    totalWeight += w;
  }

  for (const [label, w] of weightSum.entries()) {
    scores.set(label, totalWeight > 0 ? w / totalWeight : 0);
  }
  return scores;
}

function evaluateCrop(
  cropKey: string,
  mlProb: number,
  season: string,
  waterAvailability: string,
  ph: number,
  region: string,
  areaAcres: number,
) {
  const profile: CropProfile = CROP_PROFILES[cropKey] ?? {
    seasons: ['Kharif', 'Rabi'],
    water: 'Moderate',
    ph: [5.5, 7.5],
    yield_qtl: 10.0,
    cost: 15000,
    price: 3000,
  };

  const reasons: string[] = [];
  let penalty = 0;

  const favored = REGION_FAVORED_CROPS[region];
  if (favored && !favored.has(cropKey)) {
    penalty += 12.0;
    reasons.push(`Regional note: ${titleCase(cropKey)} is less common in ${region}.`);
  }

  if (!profile.seasons.includes(season)) {
    penalty += 22.0;
    reasons.push(`Season mismatch: typically grown in ${profile.seasons.join(', ')}, not ${season}.`);
  }

  const neededRank = WATER_RANK[profile.water] ?? 2;
  const availRank = WATER_RANK[waterAvailability] ?? 2;
  if (availRank < neededRank) {
    const gap = neededRank - availRank;
    penalty += 18.0 * gap;
    reasons.push(`Water stress risk: requires ${profile.water} water, but ${waterAvailability} selected.`);
  }

  const [phMin, phMax] = profile.ph;
  if (ph < phMin || ph > phMax) {
    penalty += 10.0;
    reasons.push(`Soil pH ${ph} is outside ideal ${phMin}–${phMax} range.`);
  }

  const baseScore = 45.0 + mlProb * 55.0;
  const suitabilityScore = Math.round(Math.max(10.0, Math.min(99.0, baseScore - penalty)) * 10) / 10;

  let riskLevel: 'Low' | 'Moderate' | 'High';
  if (penalty >= 25.0 || mlProb < 0.15) {
    riskLevel = 'High';
  } else if (penalty >= 10.0 || mlProb < 0.45) {
    riskLevel = 'Moderate';
  } else {
    riskLevel = 'Low';
    if (reasons.length === 0) {
      reasons.push('Strong NPK, pH, season, and water alignment.');
    }
  }

  const estYieldQtl = Math.round(profile.yield_qtl * areaAcres * 10) / 10;
  const estExpenses = Math.round(profile.cost * areaAcres);
  const estRevenue = Math.round(estYieldQtl * profile.price);
  const estProfit = estRevenue - estExpenses;

  return {
    crop: titleCase(cropKey),
    ml_probability_pct: Math.round(mlProb * 1000) / 10,
    suitability_score: suitabilityScore,
    risk_level: riskLevel,
    risk_notes: reasons,
    preferred_seasons: profile.seasons,
    water_requirement: profile.water,
    estimates: {
      is_estimate: true,
      yield_qtl: estYieldQtl,
      expenses_inr: estExpenses,
      revenue_inr: estRevenue,
      profit_inr: estProfit,
    },
  };
}

export interface CropRecommendationInput {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
  season?: string;
  water_availability?: string;
  region?: string;
  area_acres?: number;
}

export function recommendCrops(input: CropRecommendationInput) {
  const season = input.season || 'Kharif';
  const waterAvailability = input.water_availability || 'Moderate';
  const region = input.region || 'Indo-Gangetic Plains';
  const areaAcres = input.area_acres && input.area_acres > 0 ? input.area_acres : 1.0;

  const probsMap = predictProbabilities([
    input.nitrogen,
    input.phosphorus,
    input.potassium,
    input.temperature,
    input.humidity,
    input.ph,
    input.rainfall,
  ]);

  const top5 = Array.from(probsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const candidates = top5
    .map(([cropKey, prob]) =>
      evaluateCrop(cropKey, prob, season, waterAvailability, input.ph, region, areaAcres),
    )
    .sort((a, b) => b.suitability_score - a.suitability_score);

  return {
    region,
    season,
    water_availability: waterAvailability,
    area_acres: areaAcres,
    recommended_crop: candidates[0]?.crop ?? 'Rice',
    confidence: candidates[0]?.suitability_score ?? 80,
    recommendations: candidates,
    assumptions: [
      'ML probabilities are computed via standardized k-Nearest Neighbors on the crop_recommendation.csv dataset (NPK, pH, temperature, humidity, and rainfall).',
      'Yield (quintals/acre), input expenses, and mandi prices (INR) are indicative baseline estimates for comparison only.',
      'Actual farm profit depends on seed variety, pest incidence, irrigation efficiency, and local market prices.',
    ],
  };
}
