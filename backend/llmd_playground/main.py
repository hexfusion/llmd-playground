from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from llmd_playground.routers import inference, kvcache, sampler, tokenizer
from llmd_playground.services.kvcache_service import KVCacheService
from llmd_playground.services.sampler_service import SamplerService
from llmd_playground.services.tokenizer_service import TokenizerService
from llmd_playground.vllm_integration.engine import PlaygroundEngine


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    tok_service = TokenizerService()
    tok_service.preload(["Qwen/Qwen2.5-7B-Instruct"])
    app.state.tokenizer_service = tok_service

    sampler_service = SamplerService()
    sampler_service.load_snapshots()
    app.state.sampler_service = sampler_service

    kvcache_service = KVCacheService()
    kvcache_service.load_scenarios()
    app.state.kvcache_service = kvcache_service

    engine = PlaygroundEngine()
    await engine.initialize()
    app.state.engine = engine

    yield
    # Shutdown
    await engine.shutdown()


app = FastAPI(
    title="llmd-playground",
    description="Interactive visualization for LLM inference concepts",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS for development (Vite proxy is preferred, this is fallback)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tokenizer.router)
app.include_router(sampler.router)
app.include_router(kvcache.router)
app.include_router(inference.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
