import { useCallback, useEffect, useState } from 'react';
import { CloudRain, Droplets, RefreshCw, Thermometer, Wind } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatDateTime } from '../utilities/formatters.js';
import { DemoNoticeBanner, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function WeatherPage() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchWeather = useCallback(async () => {
    try {
      setError('');
      const res = await apiRequest('/weather');
      setWeather(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  async function handleAgentPoll() {
    setRefreshing(true);
    setError('');
    try {
      const res = await apiRequest('/weather/refresh', { method: 'POST' });
      setWeather(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) return <LoadingSpinner label="Fetching regional weather telemetry..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Live Weather Monitoring</h2>
          <p className="text-xs text-slate-500">
            Source: {weather?.source || 'Unavailable'} &bull; Updated {formatDateTime(weather?.fetchedAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchWeather}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload
          </button>
          <button
            onClick={handleAgentPoll}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold disabled:opacity-60"
          >
            <CloudRain className="w-3.5 h-3.5" /> {refreshing ? 'Scanning...' : 'Run Weather Agent Scan'}
          </button>
        </div>
      </div>

      {weather?.isDemoData && (
        <DemoNoticeBanner text="OpenWeatherMap API key is not configured. Showing realistic sample weather stations labeled DEMO DATA." />
      )}
      <ErrorBanner message={error} onRetry={fetchWeather} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(weather?.stations || []).map((st) => (
          <div key={st.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{st.stationName}</h3>
                  {st.isDemoData && <StatusBadge value="DEMO DATA" size="xs" />}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{st.condition}</p>
              </div>
              <StatusBadge value={st.riskLevel} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Thermometer className="w-3.5 h-3.5 text-orange-500" /> Temp
                </div>
                <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">{st.temperatureC}°C</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" /> Rain (1h / 3h)
                </div>
                <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                  {st.rainfallMm1h} <span className="text-xs font-normal text-slate-500">/ {st.rainfallMm3h} mm</span>
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Wind className="w-3.5 h-3.5 text-slate-600" /> Wind / Gust
                </div>
                <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                  {st.windSpeedKmh} <span className="text-xs font-normal text-slate-500">/ {st.windGustKmh} km/h</span>
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <p className="text-[11px] text-slate-500">Disaster Risk Index</p>
                <p className="text-lg font-bold text-slate-900 mt-1 tabular-nums">{Math.round(st.riskScore * 100)}%</p>
              </div>
            </div>

            {st.warnings?.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {st.warnings.map((w) => (
                  <span
                    key={w}
                    className="px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                  >
                    {w}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-700">No active severe meteorological warnings at this station.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
