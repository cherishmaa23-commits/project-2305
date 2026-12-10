"""Agent 3: Vehicle Tracking Agent."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from base_agent import AgentMessage, BaseAgent


class VehicleTrackingAgent(BaseAgent):
    agent_id = "vehicle-agent"
    name = "Vehicle Tracking Agent"

    def select_vehicle(
        self, correlation_id: str, vehicles: List[Dict[str, Any]]
    ) -> Tuple[Optional[Dict[str, Any]], AgentMessage]:
        available = [v for v in vehicles if v.get("status") == "Available"]
        delayed = [v for v in vehicles if v.get("status") == "Delayed"]
        chosen = available[0] if available else None

        msg = self.emit(
            correlation_id=correlation_id,
            recipient_id="delivery-agent",
            event_type="VEHICLE_ASSIGNED" if chosen else "NO_IDLE_VEHICLES",
            severity="Decision" if chosen else "Warning",
            message=(
                f"Candidate {chosen['callsign']} ({chosen['vehicle_type']}, {chosen.get('gps_source', 'SIMULATED_DEMO')})."
                if chosen
                else f"No idle vehicles available ({len(delayed)} delayed)."
            ),
            payload={"available_count": len(available), "delayed_count": len(delayed)},
        )
        return chosen, msg
