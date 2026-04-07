from pydantic import BaseModel, Field


class TokenInfo(BaseModel):
    id: int
    text: str
    byte_offset: tuple[int, int]
    index: int


class TokenizeRequest(BaseModel):
    text: str
    model: str = "Qwen/Qwen2.5-7B-Instruct"
    apply_chat_template: bool = False


class TokenizeResponse(BaseModel):
    tokens: list[TokenInfo]
    token_count: int
    model: str
    templated_text: str | None = None


class TokenizerInfo(BaseModel):
    model_id: str
    vocab_size: int
    has_chat_template: bool


class LogitToken(BaseModel):
    id: int
    text: str
    logit: float


class LogitSnapshot(BaseModel):
    id: str
    model: str
    prompt: str
    context_tokens: list[int] = []
    previous_output_tokens: list[int] = []
    vocab_size: int = 151936
    tokens: list[LogitToken]


class SnapshotInfo(BaseModel):
    id: str
    prompt: str
    model: str
    token_count: int


class SamplingParams(BaseModel):
    temperature: float = Field(default=1.0, ge=0.0, le=5.0)
    top_k: int = Field(default=-1, ge=-1, le=200)
    top_p: float = Field(default=1.0, gt=0.0, le=1.0)
    repetition_penalty: float = Field(default=1.0, ge=1.0, le=3.0)


class SampleRequest(BaseModel):
    snapshot_id: str
    params: SamplingParams = SamplingParams()


class TokenProbability(BaseModel):
    id: int
    text: str
    logit: float
    probability: float
    is_filtered: bool = False


class SamplingStage(BaseModel):
    name: str
    tokens: list[TokenProbability]
    cumulative_probabilities: list[float] = []
    cutoff_index: int | None = None


class SamplingResponse(BaseModel):
    snapshot_id: str
    prompt: str
    params: SamplingParams
    stages: list[SamplingStage]
    selected_token: TokenProbability
    random_value: float


# --- KV Cache ---


class BlockStatus(BaseModel):
    physical_id: int
    request_id: str | None = None
    status: str  # "used", "free", "cached"
    logical_id: int | None = None
    block_hash: str | None = None
    ref_count: int = 0


class BlockTable(BaseModel):
    request_id: str
    prompt: str
    logical_blocks: list[int]  # logical block indices
    physical_blocks: list[int]  # corresponding physical block indices
    tokens_generated: int = 0
    phase: str = "prefill"  # "prefill", "decode", "finished"


class PrefixCacheEntry(BaseModel):
    block_hash: str
    physical_block: int
    ref_count: int


class KVCacheStats(BaseModel):
    total_blocks: int
    used_blocks: int
    cached_blocks: int
    free_blocks: int
    cache_hit_rate: float
    gpu_memory_total_mb: float
    gpu_memory_kvcache_mb: float
    block_size_tokens: int
    block_size_bytes: int
    num_kv_heads: int
    head_dim: int
    num_layers: int


class KVCacheIteration(BaseModel):
    iteration: int
    timestamp_ms: float
    blocks: list[BlockStatus]
    block_tables: list[BlockTable]
    prefix_cache: list[PrefixCacheEntry]
    stats: KVCacheStats
    events: list[str] = []  # human-readable event log for this iteration


class KVCacheScenario(BaseModel):
    id: str
    description: str
    model: str
    iterations: list[KVCacheIteration]
