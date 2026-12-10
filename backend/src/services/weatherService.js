import { config } from '../configuration/env.js';
import { dbState } from './database.js';
import { logger } from '../utilities/logger.js';

const DEMO_WEATHER_STATIONS = [
  {
    id: 'WX-01',
    stationName: 'Alviso / South Bay Basin',
    areaId: 'AREA-01',
    latitude: 37.4258,
    longitude: -121.9742,
    temperatureC: 15.2,
    humidity: 93,
    rainfallMm1h: 22.4,
    rainfallMm3h: 62.1,
    windSpeedKmh: 46,
    windGustKmh: 68,
    condition: 'Heavy Rain & Flash Flood Risk',
    warnings: ['Flash Flood Warning', 'Urban & Small Stream Flood Advisory'],
    riskLevel: 'Critical',
    riskScore: 0.91,
  },
  {
    id: 'WX-02',
    stationName: 'Half Moon Bay Coastal',
    areaId: 'AREA-02',
    latitude: 37.4636,
    longitude: -122.4286,
    temperatureC: 13.8,
    humidity: 89,
    rainfallMm1h: 14.8,
    rainfallMm3h: 39.5,
    windSpeedKmh: 58,
    windGustKmh: 84,
    condition: 'Coastal Cyclone Gale',
    warnings: ['Coastal Gale Warning', 'High Surf & Coastal Erosion Advisory'],
    riskLevel: 'High',
    riskScore: 0.82,
  },
  {
    id: 'WX-03',
    stationName: 'Niles Canyon / Fremont Hills',
    areaId: 'AREA-03',
    latitude: 37.578,
    longitude: -121.964,
    temperatureC: 14.1,
    humidity: 91,
    rainfallMm1h: 18.2,
    rainfallMm3h: 48.0,
    windSpeedKmh: 34,
    windGustKmh: 51,
    condition: 'Soil Saturation & Mudslide Hazard',
    warnings: ['Slope Instability Watch', 'SR-84 Closure Hazard'],
    riskLevel: 'High',
    riskScore: 0.78,
  },
  {
    id: 'WX-04',
    stationName: 'Oakland Harbor / Metro East',
    areaId: 'AREA-04',
    latitude: 37.7955,
    longitude: -122.2792,
    temperatureC: 16.4,
    humidity: 78,
    rainfallMm1h: 5.4,
    rainfallMm3h: 15.0,
    windSpeedKmh: 28,
    windGustKmh: 41,
    condition: 'Moderate Rain & Gusts',
    warnings: [],
    riskLevel: 'Moderate',
    riskScore: 0.44,
  },
];

function computeWeatherRisk({ rainfallMm1h = 0, windSpeedKmh = 0 }) {
  let score = 0.15;
  const warnings = [];
  if (rainfallMm1h >= 20) {
    score += 0.55;
    warnings.push('Extreme Rainfall / Flash Flood Risk');
  } else if (rainfallMm1h >= 10) {
    score += 0.35;
    warnings.push('Heavy Precipitation Advisory');
  } else if (rainfallMm1h >= 4) {
    score += 0.15;
  }

  if (windSpeedKmh >= 55) {
    score += 0.3;
    warnings.push('Severe Gale / Cyclone Gust Warning');
  } else if (windSpeedKmh >= 35) {
    score += 0.18;
    warnings.push('High-Profile Vehicle Wind Caution');
  }

  score = Math.min(0.99, Number(score.toFixed(2)));
  const riskLevel = score >= 0.85 ? 'Critical' : score >= 0.65 ? 'High' : score >= 0.35 ? 'Moderate' : 'Low';
  return { riskScore: score, riskLevel, warnings };
}

export async function fetchWeatherSnapshot() {
  if (!config.openWeatherApiKey) {
    return {
      isDemoData: true,
      source: 'DEMO DATA (OpenWeatherMap API key not configured)',
      fetchedAt: new Date().toISOString(),
      stations: DEMO_WEATHER_STATIONS.map((s) => ({
        ...s,
        isDemoData: true,
        updatedAt: new Date().toISOString(),
      })),
    };
  }

  try {
    const stations = await Promise.all(
      DEMO_WEATHER_STATIONS.map(async (station) => {
        const url = `${config.openWeatherBaseUrl}/weather?lat=${station.latitude}&lon=${station.longitude}&appid=${config.openWeatherApiKey}&units=metric`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) {
            throw new Error(`OpenWeatherMap HTTP ${response.status}`);
          }
          const data = await response.json();
          const rainfallMm1h = data.rain?.['1h'] || 0;
          const windSpeedKmh = Number(((data.wind?.speed || 0) * 3.6).toFixed(1));
          const windGustKmh = Number(((data.wind?.gust || data.wind?.speed || 0) * 3.6).toFixed(1));
          const risk = computeWeatherRisk({ rainfallMm1h, windSpeedKmh });

          return {
            id: station.id,
            stationName: data.name || station.stationName,
            areaId: station.areaId,
            latitude: station.latitude,
            longitude: station.longitude,
            temperatureC: Number((data.main?.temp ?? station.temperatureC).toFixed(1)),
            humidity: data.main?.humidity ?? station.humidity,
            rainfallMm1h,
            rainfallMm3h: Number((rainfallMm1h * 2.4).toFixed(1)),
            windSpeedKmh,
            windGustKmh,
            condition: data.weather?.[0]?.description || 'Live Telemetry',
            warnings: risk.warnings,
            riskLevel: risk.riskLevel,
            riskScore: risk.riskScore,
            isDemoData: false,
            updatedAt: new Date().toISOString(),
          };
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    return {
      isDemoData: false,
      source: 'OpenWeatherMap Live API',
      fetchedAt: new Date().toISOString(),
      stations,
    };
  } catch (err) {
    logger.warn('OpenWeatherMap fetch failed; falling back to DEMO DATA', { error: err.message });
    return {
      isDemoData: true,
      source: `DEMO DATA (Live API fallback: ${err.message})`,
      fetchedAt: new Date().toISOString(),
      stations: DEMO_WEATHER_STATIONS.map((s) => ({
        ...s,
        isDemoData: true,
        updatedAt: new Date().toISOString(),
      })),
    };
  }
}

export function getWeatherRiskSummary(stations) {
  const criticalCount = stations.filter((s) => s.riskLevel === 'Critical').length;
  const highCount = stations.filter((s) => s.riskLevel === 'High').length;
  const activeAlerts = dbState.emergency_alerts.filter((a) => !a.acknowledged && (a.category === 'Weather' || a.category === 'Flood' || a.category === 'Cyclone'));
  return { criticalCount, highCount, activeWeatherAlerts: activeAlerts.length };
}
