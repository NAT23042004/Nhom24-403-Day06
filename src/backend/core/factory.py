from typing import Optional

from backend.core.gemini_provider import GeminiProvider
from backend.core.llm_provider import LLMProvider
from backend.core.openai_provider import OpenAIProvider


class LLMFactory:
    @staticmethod
    def get_provider(
        provider_name: str, model_name: Optional[str] = None, api_key: Optional[str] = None
    ) -> LLMProvider:
        if provider_name.lower() == "gemini":
            return GeminiProvider(model_name or "gemma-4-31b", api_key)
        elif provider_name.lower() == "openai":
            return OpenAIProvider(model_name or "gpt-4o-mini", api_key)
        else:
            raise ValueError(f"Unsupported provider: {provider_name}")
