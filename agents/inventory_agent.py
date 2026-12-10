"""Agent 2: Inventory Management Agent."""

from __future__ import annotations

from math import atan2, cos, radians, sin, sqrt
from typing import Any, Dict, List, Optional, Tuple

from base_agent import AgentMessage, BaseAgent


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    return r * 2 * atan2(sqrt(a), sqrt(1 - a))


class InventoryManagementAgent(BaseAgent):
    agent_id = "inventory-agent"
    name = "Inventory Management Agent"

    def match_supplier(
        self,
        correlation_id: str,
        suppliers: List[Dict[str, Any]],
        inventory: List[Dict[str, Any]],
        category: str,
        quantity: int,
        target_lat: float,
        target_lng: float,
    ) -> Tuple[Optional[Dict[str, Any]], List[Dict[str, Any]], AgentMessage]:
        shortages = [i for i in inventory if (i["quantity"] - i.get("reserved_quantity", 0)) < i.get("min_threshold", 50)]
        supplier_map = {s["id"]: s for s in suppliers if s.get("status") != "Offline"}

        candidates = []
        for item in inventory:
            avail = item["quantity"] - item.get("reserved_quantity", 0)
            if item["category"].lower() == category.lower() and avail >= quantity and item["supplier_id"] in supplier_map:
                sup = supplier_map[item["supplier_id"]]
                dist = _haversine_km(sup["latitude"], sup["longitude"], target_lat, target_lng)
                candidates.append({"supplier": sup, "item": item, "available": avail, "distance_km": round(dist, 1)})

        candidates.sort(key=lambda c: c["distance_km"])
        selected = candidates[0] if candidates else None

        msg = self.emit(
            correlation_id=correlation_id,
            recipient_id="delivery-agent",
            event_type="SUPPLIER_MATCHED" if selected else "STOCK_SHORTAGE",
            severity="Decision" if selected else "Warning",
            message=(
                f"Matched {selected['supplier']['name']} ({selected['available']} available, {selected['distance_km']} km)."
                if selected
                else f"No supplier holds {quantity} units in category {category}; {len(shortages)} shortages active."
            ),
            payload={"shortage_count": len(shortages)},
        )
        return selected, shortages, msg
