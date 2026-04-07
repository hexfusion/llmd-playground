# llmd-playground

See inside LLM inference. An interactive visualization tool for understanding how vLLM serves models and how llm-d orchestrates distributed inference.

Type a prompt, watch tokens flow through the pipeline, click any component to explode it open and see the internals.

## Quick Start

```bash
git clone https://github.com/hexfusion/llmd-playground
cd llmd-playground
make setup
make dev
```

Open http://localhost:5173

## What You Can Do (Phase 1)

**Tokenizer panel** -- type text and see how BPE tokenization splits it into subword tokens. Toggle "Chat template" to see the overhead: a 4-word prompt becomes 30+ tokens after the model's template wraps it.

**Sampling panel** -- explore how temperature, top-k, and top-p shape the model's output distribution. Drag sliders for instant visual feedback. Click "Sample" to see the random token selection. Switch between pipeline stages to watch each step transform the probability distribution.

## Roadmap

Phase 1 (current): Standalone tokenizer + sampling visualization
Phase 2: KV cache block visualizer connected to a live vLLM instance
Phase 3: Scheduler timeline with continuous batching visualization
Phase 4: Attention heatmaps per layer/head
Phase 5: End-to-end llm-d distributed inference visualization with progressive zoom

## Architecture

- **Backend:** Python + FastAPI (same language as vLLM, hooks stay in-process)
- **Frontend:** TypeScript + React 19 + Vite
- **Animation:** Framer Motion (zoom transitions, token particles)
- **Charts:** Visx (React-native D3 wrappers) with CSS transitions
- **State:** Zustand

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, how to add panels, and how to write educational annotations.

The easiest way to contribute is writing **annotations** -- markdown files that explain what each visualization component does. No React knowledge needed, just domain expertise and a text editor.

## License

Apache 2.0
