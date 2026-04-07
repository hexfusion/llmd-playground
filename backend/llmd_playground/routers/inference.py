"""
Unified inference endpoint.

Flow:
  1. Frontend sends prompt + sampling params
  2. PlaygroundEngine gets logits (offline GPU, server proxy, or mock)
  3. SamplerService runs the sampling pipeline over those logits
  4. Returns all stages for the frontend to render

The frontend never does math. Python is the single source of truth.
"""

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from llmd_playground.models.schemas import (
    LogitSnapshot,
    LogitToken,
    SamplingParams,
    SamplingResponse,
)
from llmd_playground.services.sampler_service import SamplerService
from llmd_playground.vllm_integration.engine import PlaygroundEngine

router = APIRouter(prefix="/api", tags=["inference"])


class InferSampleRequest(BaseModel):
    prompt: str
    params: dict = {}


class InferSampleResponse(SamplingResponse):
    source: str  # "offline", "server", "snapshot"


def _engine(request: Request) -> PlaygroundEngine:
    return request.app.state.engine


def _sampler(request: Request) -> SamplerService:
    return request.app.state.sampler_service


@router.get("/inference/status")
async def inference_status(request: Request):
    engine = _engine(request)
    return {
        "mode": engine.mode,
        "model": engine.model,
        "gpu_available": engine.mode in ("offline", "server"),
    }


@router.post("/inference/sample", response_model=InferSampleResponse)
async def infer_sample(body: InferSampleRequest, request: Request):
    """Single endpoint. Handles GPU inference with snapshot fallback."""
    engine = _engine(request)
    sampler = _sampler(request)

    params = SamplingParams(
        temperature=body.params.get("temperature", 1.0),
        top_k=body.params.get("top_k", -1),
        top_p=body.params.get("top_p", 1.0),
        repetition_penalty=body.params.get("repetition_penalty", 1.0),
    )

    # Try real inference (offline or server mode)
    if engine.mode != "mock":
        try:
            result = await engine.get_logits(body.prompt, top_n=100)
            if result.tokens:
                # Build temporary snapshot from live logits and run pipeline
                live_snapshot = LogitSnapshot(
                    id="_live",
                    model=result.model,
                    prompt=result.prompt,
                    tokens=[
                        LogitToken(id=t.get("token_id", i), text=t["text"], logit=t["logit"])
                        for i, t in enumerate(result.tokens)
                    ],
                )
                sampler._snapshots["_live"] = live_snapshot
                sampling_result = sampler.sample("_live", params)
                del sampler._snapshots["_live"]

                return InferSampleResponse(
                    **sampling_result.model_dump(),
                    source=result.source,
                )
        except Exception as e:
            # Log but don't crash -- fall through to snapshot
            import logging
            logging.getLogger(__name__).warning("Live inference failed: %s", e)

    # Fallback: best matching snapshot
    snapshot_id = sampler.find_best_snapshot(body.prompt)
    if snapshot_id is None:
        raise HTTPException(status_code=503, detail="No inference source available")

    sampling_result = sampler.sample(snapshot_id, params)
    return InferSampleResponse(**sampling_result.model_dump(), source="snapshot")


@router.post("/inference/prefix-cache-demo")
async def prefix_cache_demo(request: Request):
    """
    Demonstrate automatic prefix caching.
    Follows: vllm/examples/offline_inference/automatic_prefix_caching.py
    """
    engine = _engine(request)
    if engine.mode != "offline":
        raise HTTPException(
            status_code=503,
            detail="Prefix cache demo requires offline mode (direct GPU)",
        )

    shared_prefix = (
        "You are a helpful assistant. You answer questions accurately and concisely. "
        "Please respond to the following question: "
    )

    return await engine.get_prefix_cache_demo(
        shared_prefix=shared_prefix,
        query_a="What is the capital of France?",
        query_b="What is the capital of Germany?",
    )
