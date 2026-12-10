"""CLI entry point for the Python Multi-Agent AI Orchestrator."""

from __future__ import annotations

import json

from delivery_agent import DeliveryCoordinationAgent


def run_sample_orchestration() -> None:
    orchestrator = DeliveryCoordinationAgent()
    result = orchestrator.coordinate(
        area={"id": "AREA-01", "name": "Alviso Floodplain", "latitude": 37.4258, "longitude": -121.9742},
        category="Drinking Water",
        quantity=200,
        stations=[{"stationName": "Alviso DEMO", "rainfallMm1h": 22.4, "windSpeedKmh": 46}],
        suppliers=[{"id": "SUP-101", "name": "Central Bay Relief Depot", "latitude": 37.7955, "longitude": -122.2792, "status": "Active"}],
        inventory=[{"supplier_id": "SUP-101", "category": "Drinking Water", "quantity": 1450, "reserved_quantity": 200, "min_threshold": 400}],
        vehicles=[{"id": "VEH-04", "callsign": "BRAVO-TRK-04", "vehicle_type": "Heavy Relief Truck", "status": "Available", "gps_source": "SIMULATED_DEMO"}],
        closed_route_ids=["RTE-503"],
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    run_sample_orchestration()
