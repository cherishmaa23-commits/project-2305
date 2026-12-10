"""Base models and shared contracts for AEGIS-GRID collaborative AI agents."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List


@dataclass
class AgentMessage:
    correlation_id: str
    sender_id: str
    recipient_id: str
    event_type: str
    severity: str
    message: str
    payload: Dict[str, Any] = field(default_factory=dict)
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class BaseAgent:
    agent_id: str = "base-agent"
    name: str = "Base Agent"

    def emit(
        self,
        correlation_id: str,
        recipient_id: str,
        event_type: str,
        severity: str,
        message: str,
        payload: Dict[str, Any] | None = None,
    ) -> AgentMessage:
        return AgentMessage(
            correlation_id=correlation_id,
            sender_id=self.agent_id,
            recipient_id=recipient_id,
            event_type=event_type,
            severity=severity,
            message=message,
            payload=payload or {},
        )
