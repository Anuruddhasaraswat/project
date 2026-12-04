export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  farm_name: string;
  language: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

const TOKEN_KEY = 'agrivision_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string | unknown[] };
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail.length > 0) {
        const first = data.detail[0] as { msg?: string };
        message = first?.msg || JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export interface TopPredictionItem {
  crop: string;
  disease: string;
  predicted_class: string;
  raw_class: string;
  confidence: number;
}

export interface DiseaseScanRecord {
  id?: string;
  crop?: string;
  disease?: string;
  crop_name?: string;
  field_name?: string;
  image_filename?: string;
  predicted_class: string;
  raw_class?: string;
  confidence: number;
  top_predictions?: TopPredictionItem[];
  low_confidence: boolean;
  description: string;
  description_hi?: string;
  prevention_guidance: string[];
  prevention_guidance_hi?: string[];
  disclaimer?: string;
  disclaimer_hi?: string;
  created_at?: string;
}

export const authApi = {
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    farm_name: string;
    language?: 'en' | 'hi';
  }) =>
    apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => apiRequest<AuthUser>('/auth/me'),

  updatePreferences: (language: 'en' | 'hi') =>
    apiRequest<AuthUser>('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ language }),
    }),

  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
};

export interface FarmRecord {
  id: string;
  name: string;
  location: string;
  total_acres: number;
  created_at: string;
}

export interface FieldRecord {
  id: string;
  farm_id: string;
  name: string;
  acreage: number;
  soil_type: string;
  ph: number;
  created_at: string;
}

export interface CropRecord {
  id: string;
  field_id: string;
  name: string;
  variety: string;
  planting_date: string;
  expected_harvest_date?: string | null;
  actual_harvest_date?: string | null;
  status: 'planned' | 'growing' | 'harvested';
  created_at: string;
}

export interface ActivityRecord {
  id: string;
  field_id: string;
  crop_id?: string | null;
  activity_type:
    | 'Irrigation'
    | 'Fertilization'
    | 'Treatment'
    | 'Observation'
    | 'Scouting'
    | 'Sowing'
    | 'Harvest';
  date: string;
  quantity_or_dose?: string | null;
  notes: string;
  image_name?: string | null;
  image_data?: string | null;
  created_at: string;
}

export const farmApi = {
  listFarms: () => apiRequest<{ items: FarmRecord[] }>('/farms'),
  createFarm: (payload: { name: string; location: string; total_acres: number }) =>
    apiRequest<FarmRecord>('/farms', { method: 'POST', body: JSON.stringify(payload) }),
  updateFarm: (id: string, payload: Partial<{ name: string; location: string; total_acres: number }>) =>
    apiRequest<FarmRecord>(`/farms/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteFarm: (id: string) => apiRequest<{ deleted: string }>(`/farms/${id}`, { method: 'DELETE' }),

  listFields: () => apiRequest<{ items: FieldRecord[] }>('/fields'),
  createField: (payload: {
    farm_id: string;
    name: string;
    acreage: number;
    soil_type: string;
    ph: number;
  }) => apiRequest<FieldRecord>('/fields', { method: 'POST', body: JSON.stringify(payload) }),
  updateField: (
    id: string,
    payload: Partial<{ name: string; acreage: number; soil_type: string; ph: number }>,
  ) => apiRequest<FieldRecord>(`/fields/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteField: (id: string) =>
    apiRequest<{ deleted: string }>(`/fields/${id}`, { method: 'DELETE' }),

  listCrops: () => apiRequest<{ items: CropRecord[] }>('/crops'),
  createCrop: (payload: {
    field_id: string;
    name: string;
    variety: string;
    planting_date: string;
    expected_harvest_date?: string;
    actual_harvest_date?: string;
    status: 'planned' | 'growing' | 'harvested';
  }) => apiRequest<CropRecord>('/crops', { method: 'POST', body: JSON.stringify(payload) }),
  updateCrop: (
    id: string,
    payload: Partial<{
      name: string;
      variety: string;
      planting_date: string;
      expected_harvest_date: string;
      actual_harvest_date: string;
      status: 'planned' | 'growing' | 'harvested';
    }>,
  ) => apiRequest<CropRecord>(`/crops/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCrop: (id: string) => apiRequest<{ deleted: string }>(`/crops/${id}`, { method: 'DELETE' }),
};

export const diaryApi = {
  listActivities: () => apiRequest<{ items: ActivityRecord[] }>('/activities'),
  createActivity: (payload: {
    field_id: string;
    crop_id?: string;
    activity_type: ActivityRecord['activity_type'];
    date: string;
    quantity_or_dose?: string;
    notes: string;
    image_name?: string;
    image_data?: string;
  }) => apiRequest<ActivityRecord>('/activities', { method: 'POST', body: JSON.stringify(payload) }),
  deleteActivity: (id: string) =>
    apiRequest<{ deleted: string }>(`/activities/${id}`, { method: 'DELETE' }),
};

export interface ExpenseRecord {
  id: string;
  crop_name: string;
  category: 'seeds' | 'labour' | 'fertilizer' | 'irrigation' | 'other';
  amount: number;
  date: string;
  description: string;
  created_at: string;
}

export interface SaleRecord {
  id: string;
  crop_name: string;
  harvested_qty_kg: number;
  sold_qty_kg: number;
  price_per_kg: number;
  total_revenue: number;
  date: string;
  notes?: string;
  created_at: string;
}

export interface FinanceSummary {
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  roi_pct: number | null;
  by_category: { category: string; amount: number }[];
  crop_wise: {
    crop: string;
    expenses: number;
    revenue: number;
    profit_loss: number;
    roi_pct: number | null;
    harvested_qty_kg: number;
    sold_qty_kg: number;
  }[];
  expenses: ExpenseRecord[];
  sales: SaleRecord[];
  available_crops: string[];
}

export const financeApi = {
  getSummary: (filters?: { crop?: string; start_date?: string; end_date?: string }) => {
    const params = new URLSearchParams();
    if (filters?.crop && filters.crop !== 'All') params.set('crop', filters.crop);
    if (filters?.start_date) params.set('start_date', filters.start_date);
    if (filters?.end_date) params.set('end_date', filters.end_date);
    const qs = params.toString();
    return apiRequest<FinanceSummary>(`/finance/summary${qs ? `?${qs}` : ''}`);
  },
  createExpense: (payload: {
    crop_name: string;
    category: ExpenseRecord['category'];
    amount: number;
    date: string;
    description: string;
  }) => apiRequest<ExpenseRecord>('/expenses', { method: 'POST', body: JSON.stringify(payload) }),
  deleteExpense: (id: string) =>
    apiRequest<{ deleted: string }>(`/expenses/${id}`, { method: 'DELETE' }),

  createSale: (payload: {
    crop_name: string;
    harvested_qty_kg: number;
    sold_qty_kg: number;
    price_per_kg: number;
    date: string;
    notes?: string;
  }) => apiRequest<SaleRecord>('/sales', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSale: (id: string) => apiRequest<{ deleted: string }>(`/sales/${id}`, { method: 'DELETE' }),
};

export interface WeatherAlert {
  severity: 'low' | 'moderate' | 'high';
  en: string;
  hi: string;
}

export interface WeatherResponse {
  location: string;
  current: {
    temp_c: number;
    humidity_pct: number;
    rain_mm: number;
    wind_kmh: number;
    condition: string;
  };
  forecast: {
    date: string;
    high_c: number;
    low_c: number;
    humidity_pct: number;
    rain_mm: number;
    condition: string;
  }[];
  alerts: WeatherAlert[];
  disease_risk: {
    level: 'Low' | 'Moderate' | 'High';
    en: string;
    hi: string;
  };
  rules_documented: string[];
}

export const weatherApi = {
  getByLocation: (location: string) =>
    apiRequest<WeatherResponse>(`/weather?location=${encodeURIComponent(location)}`),
};

export interface CropCandidate {
  crop: string;
  ml_probability_pct: number;
  suitability_score: number;
  risk_level: 'Low' | 'Moderate' | 'High';
  risk_notes: string[];
  preferred_seasons: string[];
  water_requirement: string;
  estimates: {
    is_estimate: boolean;
    yield_qtl: number;
    expenses_inr: number;
    revenue_inr: number;
    profit_inr: number;
  };
}

export interface CropRecommendationResult {
  region: string;
  season: string;
  water_availability: string;
  area_acres: number;
  recommended_crop: string;
  confidence: number;
  recommendations: CropCandidate[];
  assumptions: string[];
}

export const cropApi = {
  predict: (payload: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    temperature: number;
    humidity: number;
    ph: number;
    rainfall: number;
    season: 'Kharif' | 'Rabi' | 'Zaid' | 'Perennial';
    water_availability: 'Low' | 'Moderate' | 'High';
    region: string;
    area_acres: number;
  }) =>
    apiRequest<CropRecommendationResult>('/crop-recommendation/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const diseaseApi = {
  getModelStatus: () =>
    apiRequest<{
      model_trained: boolean;
      model_file: string;
      model_repo?: string;
      architecture?: string;
    }>('/disease-scans/model-status'),

  listScans: () => apiRequest<{ items: DiseaseScanRecord[] }>('/disease-scans'),

  predictPublic: async (file: File): Promise<DiseaseScanRecord> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/predict', { method: 'POST', body: form });
    if (!res.ok) {
      let message = `Prediction failed (${res.status})`;
      try {
        const data = (await res.json()) as { detail?: string };
        if (data.detail) message = data.detail;
      } catch {
        // ignore non-JSON body
      }
      throw new Error(message);
    }
    return res.json() as Promise<DiseaseScanRecord>;
  },

  predictLeaf: (file: File, cropName: string, fieldName: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('crop_name', cropName);
    form.append('field_name', fieldName);
    return apiRequest<DiseaseScanRecord>('/disease-scans/predict', {
      method: 'POST',
      body: form,
    });
  },
};
