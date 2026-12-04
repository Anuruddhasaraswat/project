export interface FarmSummary {
  farm_name: string;
  total_acreage: number;
  avg_ndvi: number;
  ndvi_delta: string;
  avg_soil_moisture: number;
  soil_ph: number;
  active_sensors: number;
  alerts_count: number;
}

export interface NdviPoint {
  date: string;
  ndvi: number;
  moisture: number;
  benchmark: number;
}

export interface FieldZone {
  id: string;
  name: string;
  crop: string;
  acreage: number;
  ndvi: number;
  moisture_pct: number;
  ph: number;
  nitrogen_ppm: number;
  phosphorus_ppm: number;
  potassium_ppm: number;
  status: 'optimal' | 'watch' | 'attention';
}

export interface SoilNutrient {
  nutrient: string;
  current: number;
  optimal_min: number;
  optimal_max: number;
  unit: string;
}

export interface DashboardData {
  farm_summary: FarmSummary;
  ndvi_trend: NdviPoint[];
  fields: FieldZone[];
  soil_nutrients: SoilNutrient[];
}

export interface DiagnosticResult {
  id: string;
  timestamp: string;
  filename?: string;
  crop_type: string;
  field_name: string;
  diagnosis: string;
  severity: 'healthy' | 'moderate' | 'high';
  confidence: number;
  affected_area_pct: number;
  spectral_metrics?: {
    excess_green_index: number;
    healthy_foliage_pct: number;
    chlorosis_pct: number;
    necrosis_pct: number;
  };
  summary?: string;
  recommendations?: string[];
}

export interface WeatherDay {
  day: string;
  high_c: number;
  low_c: number;
  rain_mm: number;
  rain_prob: number;
  condition: string;
  et0: number;
}

export interface YieldForecast {
  crop: string;
  field: string;
  projected_t_ha: number;
  last_season_t_ha: number;
  delta_pct: string;
  harvest_window: string;
  confidence: number;
}

export interface ForecastData {
  current_weather: {
    location: string;
    temp_c: number;
    condition: string;
    humidity_pct: number;
    wind_kmh: number;
    et0_mm: number;
    gdd_accumulated: number;
  };
  seven_day_weather: WeatherDay[];
  yield_forecasts: YieldForecast[];
}

export interface IrrigationZone {
  id: string;
  name: string;
  crop: string;
  acreage: number;
  moisture_pct: number;
  target_moisture_pct: number;
  flow_rate_lpm: number;
  status: 'active' | 'idle' | 'scheduled' | 'attention';
  next_schedule: string;
  duration_min: number;
  valve_health: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'Seeds' | 'Fertilizer' | 'Soil Amendment' | 'Crop Protection' | 'Irrigation' | 'Equipment';
  quantity: number;
  unit: string;
  reorder_level: number;
  supplier: string;
  last_updated: string;
}
