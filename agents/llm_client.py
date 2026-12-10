"""Secure LLM client wrapper with deterministic rule-based fallback."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, Optional

import httpx


class LLMClient:
    """Calls an OpenAI-compatible LLM endpoint when LLM_API_KEY is configured."""

    def __init__(self) -> None:
        self.api_key: str = os.getenv("LLM_API_KEY", "")
        self.base_url: str = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        self.model: str = os.getenv("LLM_MODEL", "gpt-4o-mini")

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def summarize(self, system_prompt: str, context: Dict[str, Any], fallback_text: str) -> str:
        if not self.is_configured:
            return fallback_text

        try:
            with httpx.Client(timeout=8.0) as client:
                response = client.post(
                    f"{self.base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": self.model,
                        "temperature": 0.2,
                        "max_tokens": 200,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": json.dumps(context)},
                        ],
                    },
                )
                response.raise_for_status()
                data = response.json()
                content: Optional[str] = data.get("choices", [{}])[0].get("message", {}).get("content")
                return content.strip() if content else fallback_text
        except Exception:
            return fallback_text
