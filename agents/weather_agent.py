"""Agent 1: Weather Monitoring Agent."""

from __future__ import annotations

import os
from typing import Any, Dict, List, Tuple

import httpx

from base_agent import AgentMessage, BaseAgent


class WeatherMonitoringAgent(BaseAgent):
    agent_id = "weather-agent"
    name = "Weather Monitoring Agent"

    def evaluate(self, correlation_id: str, stations: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], AgentMessage]:
        api_key = os.getenv("OPENWEATHER_API_KEY", "")
        is_demo = not bool(api_key)
        severe: List[Dict[str, Any]] = []

        for st in stations:
            rain_1h = float(st.get("rainfallMm1h", 0))
            wind_kmh = float(st.get("windSpeedKmh", 0))
            if api_key and "latitude" in st and "longitude" in st:
                try:
                    with httpx.Client(timeout=5.0) as client:
                        resp = client.get(
                            f"{os.getenv('OPENWEATHER_BASE_URL', 'https://api.openweathermap.org/data/2.5')}/weather",
                            params={"lat": st["latitude"], "lon": st["longitude"], "appid": api_key, "units": "metric"},
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            rain_1h = float(data.get("rain", {}).get("1h", 0))
                            wind_kmh = float(data.get("wind", {}).get("speed", 0)) * 3.6
                            is_demo = False
                except Exception:
                    is_demo = True

            if rain_1h >= 15.0 or wind_kmh >= 50.0:
                severe.append({**st, "rainfallMm1h": rain_1h, "windSpeedKmh": wind_kmh, "is_demo_data": is_demo})

        msg = self.emit(
            correlation_id=correlation_id,
            recipient_id="delivery-agent",
            event_type="WEATHER_RISK_DETECTED" if severe else "WEATHER_NOMINAL",
            severity="Alert" if severe else "Info",
            message=f"Evaluated {len(stations)} stations ({'DEMO' if is_demo else 'LIVE'}); {len(severe)} elevated risk zones.",
            payload={"severe_count": len(severe), "is_demo": is_demo},
        )
        return severe, msg
