"""Agent 4: Route Optimization Agent with safety verification guardrails."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from base_agent import AgentMessage, BaseAgent


class RouteOptimizationAgent(BaseAgent):
    agent_id = "route-agent"
    name = "Route Optimization Agent"

    def propose_route(
        self,
        correlation_id: str,
        origin: Dict[str, Any],
        destination: Dict[str, Any],
        closed_route_ids: List[str],
    ) -> Tuple[Dict[str, Any], AgentMessage]:
        # Safety invariant: never label a route as safe/Verified Clear without authoritative confirmation.
        proposed = {
            "origin_name": origin.get("name", "Staging Depot"),
            "destination_name": destination.get("name", "Disaster Zone"),
            "verification_status": "Unverified - Field Caution",
            "requires_human_approval": True,
            "avoided_closures": closed_route_ids,
        }

        msg = self.emit(
            correlation_id=correlation_id,
            recipient_id="delivery-agent",
            event_type="ROUTE_PROPOSED",
            severity="Warning",
            message=(
                f"Proposed route to {proposed['destination_name']} avoiding {len(closed_route_ids)} closed roads. "
                "Marked 'Unverified - Field Caution' pending human & DOT approval."
            ),
            payload=proposed,
        )
        return proposed, msg
