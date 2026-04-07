# Frontend Data Flow

One prompt drives all three panels. The data flows in a clear pipeline:

```
User types prompt
      |
      v
  [Prompt Store]  (shared state -- single source of truth)
      |
      +---> TokenizerPanel
      |       calls: POST /api/tokenize
      |       gets:  tokens[] with IDs, text, byte offsets
      |       shows: colored tokens grouped by block
      |       emits: tokenCount -> KV Cache panel
      |
      +---> KVCachePanel
      |       input: tokenCount from tokenizer
      |       shows: block grid, GPU memory math
      |       pure client-side (no API call)
      |
      +---> SamplerPanel
              calls: POST /api/inference/logits (live vLLM)
              falls back to: POST /api/sample (pre-recorded snapshots)
              gets:  top-N logits for the next token after this prompt
              shows: probability distribution, sampling pipeline
```

## Key Principles

1. **Single prompt, three views.** Changing the prompt updates all panels.
2. **Each panel does one thing.** Tokenizer = text-to-tokens. KV Cache = tokens-to-blocks. Sampler = what-comes-next.
3. **Graceful degradation.** Without a GPU, tokenizer and KV cache work. Sampler falls back to snapshots.
4. **Colors are shared.** Block N in the tokenizer = Block N in the KV cache grid. Same palette, same meaning.
