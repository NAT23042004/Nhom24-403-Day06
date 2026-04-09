from typing import Any, Dict

from backend.telemetry.logger import logger


class PerformanceTracker:
    """
    Tracking industry-standard metrics for LLMs (Tokens, Latency, Cost).
    """

    def __init__(self):
        self.session_metrics = []

    def track_request(self, provider: str, model: str, usage: Dict[str, int], latency_ms: int):
        """
        Logs a single request metric to our telemetry system.
        """
        metric = {
            "provider": provider,
            "model": model,
            "prompt_tokens": usage.get("prompt_tokens", 0),
            "completion_tokens": usage.get("completion_tokens", 0),
            "total_tokens": usage.get("total_tokens", 0),
            "latency_ms": latency_ms,
            "cost_usd": self._calculate_cost(model, usage),
        }
        self.session_metrics.append(metric)
        logger.log_event("LLM_METRIC", metric)

    def _calculate_cost(self, model: str, usage: Dict[str, int]) -> float:
        """
        Approximate pricing for popular models (per 1M tokens).
        """
        prompt_tokens = usage.get("prompt_tokens", 0)
        completion_tokens = usage.get("completion_tokens", 0)

        # Pricing per 1M tokens (Approximated)
        rates = {
            "gemini-2.5-flash": {"input": 0.075, "output": 0.3},
            "gemma-4-31b": {"input": 0.1, "output": 0.5},
            "gpt-4o-mini": {"input": 0.150, "output": 0.6},
            "default": {"input": 0.1, "output": 0.5},
        }

        rate = rates.get(model.lower(), rates["default"])

        cost = (prompt_tokens / 1_000_000) * rate["input"] + (completion_tokens / 1_000_000) * rate["output"]
        return round(cost, 6)

    def get_session_summary(self) -> Dict[str, Any]:
        """Returns a summary of all requests in the current session."""
        total_tokens = sum(m["total_tokens"] for m in self.session_metrics)
        total_cost = sum(m["cost_usd"] for m in self.session_metrics)
        avg_latency = (
            sum(m["latency_ms"] for m in self.session_metrics) / len(self.session_metrics)
            if self.session_metrics
            else 0
        )

        return {
            "total_requests": len(self.session_metrics),
            "total_tokens": total_tokens,
            "total_cost_usd": round(total_cost, 6),
            "avg_latency_ms": round(avg_latency, 2),
        }


# Global tracker instance
tracker = PerformanceTracker()
