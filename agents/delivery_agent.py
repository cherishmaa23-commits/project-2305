"""Agent 5: Delivery Coordination Agent & Central Orchestrator."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List

from base_agent import AgentMessage, BaseAgent
from inventory_agent import InventoryManagementAgent
from llm_client import LLMClient
from route_agent import RouteOptimizationAgent
from vehicle_agent import VehicleTrackingAgent
from weather_agent import WeatherMonitoringAgent


class DeliveryCoordinationAgent(BaseAgent):
    agent_id = "delivery-agent"
    name = "Delivery Coordination Agent"

    def __init__(self) -> None:
        self.llm = LLMClient()
        self.weather_agent = WeatherMonitoringAgent()
        self.inventory_agent = InventoryManagementAgent()
        self.vehicle_agent = VehicleTrackingAgent()
        self.route_agent = RouteOptimizationAgent()

    def coordinate(
        self,
        area: Dict[str, Any],
        category: str,
        quantity: int,
        stations: List[Dict[str, Any]],
        suppliers: List[Dict[str, Any]],
        inventory: List[Dict[str, Any]],
        vehicles: List[Dict[str, Any]],
        closed_route_ids: List[str],
    ) -> Dict[str, Any]:
        correlation_id = f"CORR-{uuid.uuid4().hex[:6].upper()}"
        logs: List[AgentMessage] = []

        severe_weather, wx_msg = self.weather_agent.evaluate(correlation_id, stations)
        logs.append(wx_msg)

        supplier_match, _, inv_msg = self.inventory_agent.match_supplier(
            correlation_id, suppliers, inventory, category, quantity, area["latitude"], area["longitude"]
        )
        logs.append(inv_msg)

        vehicle, veh_msg = self.vehicle_agent.select_vehicle(correlation_id, vehicles)
        logs.append(veh_msg)

        origin = supplier_match["supplier"] if supplier_match else {"name": "Default Staging Depot"}
        route_proposal, rte_msg = self.route_agent.propose_route(correlation_id, origin, area, closed_route_ids)
        logs.append(rte_msg)

        fallback_summary = (
            f"Recommended Pending order for {area['name']} ({quantity} {category}) via {origin['name']} "
            f"and {vehicle['callsign'] if vehicle else 'TBD'}. Human dispatch approval required."
        )
        summary = self.llm.summarize(
            "Summarize emergency relief order coordination in 2 sentences. Never label unverified routes as safe.",
            {
                "area": area["name"],
                "severe_weather_count": len(severe_weather),
                "supplier": origin.get("name"),
                "vehicle": vehicle.get("callsign") if vehicle else None,
                "route_status": route_proposal["verification_status"],
            },
            fallback_summary,
        )

        logs.append(
            self.emit(
                correlation_id=correlation_id,
                recipient_id="human-commander",
                event_type="APPROVAL_REQUIRED",
                severity="Decision",
                message=summary,
                payload={"status": "Pending", "requires_human_approval": True},
            )
        )

        return {
            "correlation_id": correlation_id,
            "recommended_order": {
                "emergency_location": area["name"],
                "category": category,
                "quantity": quantity,
                "assigned_supplier_id": supplier_match["supplier"]["id"] if supplier_match else None,
                "assigned_vehicle_id": vehicle["id"] if vehicle else None,
                "status": "Pending",
                "approval_required": True,
                "summary": summary,
            },
            "route_proposal": route_proposal,
            "logs": [log.__dict__ for log in logs],
        }
