export interface BlockStatus {
  physical_id: number;
  request_id: string | null;
  status: 'used' | 'free' | 'cached';
  logical_id: number | null;
  block_hash: string | null;
  ref_count: number;
}

export interface BlockTable {
  request_id: string;
  prompt: string;
  logical_blocks: number[];
  physical_blocks: number[];
  tokens_generated: number;
  phase: 'prefill' | 'decode' | 'finished';
}

export interface PrefixCacheEntry {
  block_hash: string;
  physical_block: number;
  ref_count: number;
}

export interface KVCacheStats {
  total_blocks: number;
  used_blocks: number;
  cached_blocks: number;
  free_blocks: number;
  cache_hit_rate: number;
  gpu_memory_total_mb: number;
  gpu_memory_kvcache_mb: number;
  block_size_tokens: number;
  block_size_bytes: number;
  num_kv_heads: number;
  head_dim: number;
  num_layers: number;
}

export interface KVCacheIteration {
  iteration: number;
  timestamp_ms: number;
  blocks: BlockStatus[];
  block_tables: BlockTable[];
  prefix_cache: PrefixCacheEntry[];
  stats: KVCacheStats;
  events: string[];
}

export interface ScenarioInfo {
  id: string;
  description: string;
  model: string;
  num_iterations: number;
}
