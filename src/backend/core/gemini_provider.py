import os
import time
from typing import Any, Dict, Generator, Optional

import google.genai as genai

from backend.core.llm_provider import LLMProvider


class GeminiProvider(LLMProvider):
    def __init__(self, model_name: str = "gemma-4-31b", api_key: Optional[str] = None):
        super().__init__(model_name, api_key)
        if not self.api_key:
            self.api_key = os.getenv("GEMINI_API_KEY")
        self.client = None

    def _get_client(self):
        if self.client is not None:
            return self.client
        if not self.api_key:
            raise ValueError(
                "GEMINI_API_KEY is missing. Set GEMINI_API_KEY in .env before calling Gemini provider."
            )
        self.client = genai.Client(api_key=self.api_key)
        return self.client

    def generate(self, prompt: str, system_prompt: Optional[str] = None) -> Dict[str, Any]:
        start_time = time.time()

        # In Gemini, system instruction is passed during model initialization
        # or as a prefix in the prompt. For this implementation, we prepend it.
        full_prompt = prompt
        if system_prompt:
            full_prompt = f"System: {system_prompt}\n\nUser: {prompt}"

        client = self._get_client()
        response = client.models.generate_content(model=self.model_name, contents=full_prompt)

        end_time = time.time()
        latency_ms = int((end_time - start_time) * 1000)

        # Gemini usage data is in response.usage_metadata
        content = response.text
        usage_metadata = getattr(response, "usage_metadata", None)
        usage = {
            "prompt_tokens": getattr(usage_metadata, "prompt_token_count", 0) if usage_metadata else 0,
            "completion_tokens": getattr(usage_metadata, "candidates_token_count", 0) if usage_metadata else 0,
            "total_tokens": getattr(usage_metadata, "total_token_count", 0) if usage_metadata else 0,
        }

        return {"content": content, "usage": usage, "latency_ms": latency_ms, "provider": "google"}

    def stream(self, prompt: str, system_prompt: Optional[str] = None) -> Generator[str, None, None]:
        full_prompt = prompt
        if system_prompt:
            full_prompt = f"System: {system_prompt}\n\nUser: {prompt}"

        client = self._get_client()
        response = client.models.generate_content_stream(model=self.model_name, contents=full_prompt)
        for chunk in response:
            chunk_text = getattr(chunk, "text", None)
            if chunk_text:
                yield chunk_text
