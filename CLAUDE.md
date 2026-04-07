# llmd-playground

Interactive visualization tool for understanding LLM inference (vLLM + llm-d).
Watch tokens flow through the inference pipeline, click any component to explode it open.

## Git Commits

Do not add `Co-Authored-By` trailers to git commit messages.

## Architecture

- **Backend:** Python + FastAPI (`backend/`)
- **Frontend:** TypeScript + React 19 + Vite (`frontend/`)
- **Animation:** Framer Motion (zoom transitions via `layoutId`, particle paths)
- **Charts:** Visx (React-native D3 wrappers) with CSS transitions on SVG rects
- **State:** Zustand (multiple small stores: zoom, playback, per-panel)
- **Zoom:** Zustand + `pushState` (NOT React Router -- `layoutId` doesn't survive route unmounts)

## Key Design Decisions

- Zoom levels as Zustand state, not routes. URL sync via `pushState`.
- Client-side sampling math in `samplerMath.ts` -- no backend round-trip on slider drag.
- Tokenizer files bundled in repo (no network dependency on HuggingFace Hub).
- CSS transitions for chart bar animations (not Framer Motion on Visx elements).
- Particles discard on zoom transitions -- re-seed at new zoom level.
- Error boundaries per panel -- buggy contributor panel doesn't crash the app.

## Project Structure

```
backend/
  llmd_playground/
    main.py                       # FastAPI app, lifespan, CORS
    routers/                      # API endpoints
    services/                     # Business logic
    models/                       # Pydantic schemas
    data/                         # Bundled tokenizers + logit snapshots

frontend/src/
  app/                            # Root component, entry point
  features/                      # Cross-cutting systems
    zoom/                         # ZoomController (Zustand + pushState)
    playback/                     # Speed, pause, step controls
    particles/                    # SVG particle animation
    annotations/                  # Markdown hook system
  panels/                         # Domain-specific visualization panels
    registry.ts                   # PanelDefinition[]
    tokenizer/                    # BPE tokenization viz
    sampler/                      # Sampling parameter playground
  views/                          # Zoom level compositions
  shared/                         # Reusable primitives

annotations/                      # Markdown callouts with frontmatter
```

## Adding a Panel

```bash
make new-panel name=my-feature
```

This generates panel component, store, and registry entry. See `CONTRIBUTING.md`.

## Commands

```bash
make setup    # Install all dependencies
make dev      # Run backend + frontend with hot reload
make test     # Run all tests
make lint     # Lint backend + frontend
```

## Design Doc

Full design at `~/projects/hexfusion/design/work/llm-d/vllm-serving/VLLM-PLAYGROUND.md`
