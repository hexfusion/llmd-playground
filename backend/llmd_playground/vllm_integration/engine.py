"""
vLLM integration for the playground.

Uses vLLM's Python API directly (not HTTP) for deep instrumentation.
Follows the same patterns as vLLM's examples/offline_inference/basic.py
and examples/offline_inference/llm_engine_example.py.

Three modes of operation:
  1. OFFLINE: Load model directly via vLLM's LLM class (GPU required)
  2. SERVER: Proxy to a running vLLM HTTP server (GPU on remote machine)
  3. MOCK: No GPU, use pre-recorded snapshots (development/CI)

The mode is auto-detected:
  - If VLLM_URL is set -> SERVER mode
  - If GPU available and model specified -> OFFLINE mode
  - Otherwise -> MOCK mode
"""

import logging
import os
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# Model configuration
DEFAULT_MODEL = "Qwen/Qwen2.5-7B-Instruct-AWQ"
DEFAULT_MAX_MODEL_LEN = 2048
DEFAULT_QUANTIZATION = "awq"


@dataclass
class LogitResult:
    """Result of a single inference call with logprobs."""
    prompt: str
    model: str
    tokens: list[dict]       # [{text, logit, token_id}, ...] sorted by logit desc
    generated_text: str      # the token that was actually generated
    source: str              # "offline", "server", or "mock"


class PlaygroundEngine:
    """
    Wraps vLLM for playground use. Thin layer that handles mode detection
    and provides a clean interface for the FastAPI routers.

    Usage:
        engine = PlaygroundEngine()
        await engine.initialize()

        result = await engine.get_logits("The capital of France is")
        # result.tokens = [{"text": " Paris", "logit": 8.2}, ...]
    """

    def __init__(self):
        self._mode: str = "mock"
        self._llm = None          # vLLM LLM instance (offline mode)
        self._client = None       # httpx client (server mode)
        self._vllm_url: str | None = os.environ.get("VLLM_URL")
        self._model: str = os.environ.get("PLAYGROUND_MODEL", DEFAULT_MODEL)

    @property
    def mode(self) -> str:
        return self._mode

    @property
    def model(self) -> str:
        return self._model

    async def initialize(self):
        """
        Auto-detect mode and initialize.

        Priority:
          1. VLLM_URL set -> server mode (proxy to external vLLM)
          2. torch.cuda.is_available() -> offline mode (load model locally)
          3. Neither -> mock mode (use snapshots)
        """
        # Try server mode first
        if self._vllm_url:
            try:
                import httpx
                self._client = httpx.AsyncClient(
                    base_url=self._vllm_url,
                    timeout=30.0,
                )
                resp = await self._client.get("/health")
                if resp.status_code == 200:
                    self._mode = "server"
                    logger.info("Engine mode: SERVER (%s)", self._vllm_url)
                    return
            except Exception as e:
                logger.warning("vLLM server at %s not reachable: %s", self._vllm_url, e)

        # Try offline mode (direct GPU)
        try:
            import torch
            if torch.cuda.is_available():
                self._init_offline()
                return
        except ImportError:
            pass

        # Fallback to mock
        self._mode = "mock"
        logger.info("Engine mode: MOCK (no GPU, using snapshots)")

    def _init_offline(self):
        """
        Load vLLM model directly. Follows the pattern from:
        vllm/examples/offline_inference/basic.py

        This gives us deep access to logits, KV cache state, and
        scheduler internals -- things the HTTP API doesn't expose.
        """
        from vllm import LLM

        logger.info("Loading model %s for offline inference...", self._model)
        self._llm = LLM(
            model=self._model,
            max_model_len=DEFAULT_MAX_MODEL_LEN,
            quantization=DEFAULT_QUANTIZATION,
            enable_prefix_caching=True,
            gpu_memory_utilization=0.85,
        )
        self._mode = "offline"
        logger.info("Engine mode: OFFLINE (model loaded on GPU)")

    async def get_logits(self, prompt: str, top_n: int = 20) -> LogitResult:
        """
        Run one forward pass and return the top-N logits for the next token.

        This is the core function that connects the playground to real inference.
        The sampler panel calls this to show real probability distributions.
        """
        if self._mode == "offline":
            return self._get_logits_offline(prompt, top_n)
        elif self._mode == "server":
            return await self._get_logits_server(prompt, top_n)
        else:
            raise RuntimeError("No inference available (mock mode)")

    def _get_logits_offline(self, prompt: str, top_n: int) -> LogitResult:
        """
        Get logits using vLLM's offline LLM.generate() with logprobs.

        Follows: vllm/examples/offline_inference/basic.py
        Key addition: logprobs=top_n to capture the probability distribution.
        """
        from vllm import SamplingParams

        params = SamplingParams(
            temperature=1.0,
            max_tokens=1,
            logprobs=top_n,
        )

        outputs = self._llm.generate([prompt], params)
        output = outputs[0]

        tokens = []
        if output.outputs[0].logprobs:
            # logprobs[0] is a dict for the first generated token position
            # Each entry maps token_id -> Logprob(logprob, rank, decoded_token)
            logprobs_dict = output.outputs[0].logprobs[0]
            for token_id, logprob_obj in sorted(
                logprobs_dict.items(), key=lambda x: x[1].logprob, reverse=True
            ):
                tokens.append({
                    "text": logprob_obj.decoded_token,
                    "logit": logprob_obj.logprob,
                    "token_id": token_id,
                })

        return LogitResult(
            prompt=prompt,
            model=self._model,
            tokens=tokens[:top_n],
            generated_text=output.outputs[0].text.strip(),
            source="offline",
        )

    async def _get_logits_server(self, prompt: str, top_n: int) -> LogitResult:
        """
        Get logits by proxying to a vLLM HTTP server.
        Uses the OpenAI-compatible /v1/completions endpoint with logprobs.
        """
        resp = await self._client.post(
            "/v1/completions",
            json={
                "model": self._model,
                "prompt": prompt,
                "max_tokens": 1,
                "temperature": 1.0,
                "logprobs": top_n,
                "echo": False,
            },
        )
        resp.raise_for_status()
        data = resp.json()

        choice = data["choices"][0]
        top_logprobs = choice.get("logprobs", {}).get("top_logprobs", [{}])

        tokens = []
        if top_logprobs:
            for token_text, logprob in sorted(
                top_logprobs[0].items(), key=lambda x: x[1], reverse=True
            ):
                tokens.append({
                    "text": token_text,
                    "logit": logprob,
                })

        return LogitResult(
            prompt=prompt,
            model=self._model,
            tokens=tokens[:top_n],
            generated_text=choice.get("text", "").strip(),
            source="server",
        )

    async def get_prefix_cache_demo(
        self, shared_prefix: str, query_a: str, query_b: str
    ) -> dict:
        """
        Demonstrate prefix caching by running two queries that share a prefix.
        The second query should be faster due to KV cache reuse.

        Follows: vllm/examples/offline_inference/automatic_prefix_caching.py
        """
        import time

        if self._mode != "offline":
            raise RuntimeError("Prefix cache demo requires offline mode (direct GPU)")

        from vllm import SamplingParams
        params = SamplingParams(temperature=0, max_tokens=50)

        prompt_a = shared_prefix + query_a
        prompt_b = shared_prefix + query_b

        # First query (cold -- no cache)
        start = time.perf_counter()
        output_a = self._llm.generate([prompt_a], params)
        time_a = time.perf_counter() - start

        # Second query (warm -- shared prefix cached)
        start = time.perf_counter()
        output_b = self._llm.generate([prompt_b], params)
        time_b = time.perf_counter() - start

        return {
            "shared_prefix_tokens": len(shared_prefix.split()),
            "query_a": {
                "prompt": prompt_a[-80:],
                "output": output_a[0].outputs[0].text.strip(),
                "time_ms": round(time_a * 1000, 1),
            },
            "query_b": {
                "prompt": prompt_b[-80:],
                "output": output_b[0].outputs[0].text.strip(),
                "time_ms": round(time_b * 1000, 1),
            },
            "speedup": round(time_a / time_b, 2) if time_b > 0 else 0,
            "cache_hit": time_b < time_a,
        }

    async def shutdown(self):
        """Clean up resources."""
        if self._client:
            await self._client.aclose()
        # LLM cleanup is handled by Python GC
