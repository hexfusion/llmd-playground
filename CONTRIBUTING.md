# Contributing to llmd-playground

## Quick Setup

```bash
git clone https://github.com/hexfusion/llmd-playground
cd llmd-playground
make setup    # installs uv + node dependencies
make dev      # starts backend (:8000) + frontend (:5173)
```

Open http://localhost:5173 in your browser.

## Ways to Contribute

### 1. Write an annotation (no code required)

Annotations are markdown files that explain what a visualization component does. This is the easiest way to contribute -- you just need domain knowledge and a text editor.

**Create a file** in `annotations/` with YAML frontmatter:

```markdown
---
component: engine.scheduler
trigger: manual
highlight: [scheduler.token_budget]
author: Your Name
references: ["vllm/v1/core/sched/scheduler.py"]
difficulty: beginner
---

# Your Title

Your explanation here. Use markdown formatting.
```

See `annotations/schema.md` for the full frontmatter specification and valid component IDs.

**Validate** your annotation:

```bash
make lint-annotations
```

**Tutorial paths:** Group related annotations in a subdirectory with numbered prefixes:

```
annotations/my-tutorial/
  01-first-concept.md
  02-second-concept.md
```

### 2. Add a visualization panel

Panels are React components that visualize a specific part of the inference pipeline.

**Scaffold a new panel:**

```bash
make new-panel name=my-panel-name
```

This generates:
- `frontend/src/panels/my-panel-name/MyPanelNamePanel.tsx` -- the React component
- `frontend/src/panels/my-panel-name/useMyPanelNameStore.ts` -- Zustand store
- `backend/llmd_playground/hooks/my_panel_name.py` -- event hook (Phase 2+)

Then add the panel to `frontend/src/panels/registry.ts` (the scaffold command prints the exact entry to add).

**Panel guidelines:**
- Use Visx for charts, CSS transitions for bar animations (not Framer Motion on SVG)
- Use the panel's own Zustand store for local state
- Wrap expensive computations in `useMemo`
- Include `references` in the registry entry pointing to the vLLM source files your panel visualizes

### 3. Improve existing panels

Look at the existing panels in `frontend/src/panels/` for examples:
- `tokenizer/` -- REST API integration, debounced input, portal-based tooltips
- `sampler/` -- client-side computation (`samplerMath.ts`), interactive sliders, bar chart

### 4. Fix bugs or improve infrastructure

Check GitHub Issues for `good-first-issue` labels.

## Development

### Project structure

```
backend/           Python FastAPI backend
  llmd_playground/
    main.py        App entry point
    routers/       API endpoints
    services/      Business logic
    models/        Pydantic schemas
    data/          Bundled tokenizers + logit snapshots

frontend/          TypeScript React frontend
  src/
    app/           Root component
    panels/        Visualization panels (add new ones here)
    shared/        Reusable API clients, types, hooks

annotations/       Markdown callouts with frontmatter
scripts/           Dev tools (lint, scaffold)
```

### Commands

```bash
make dev              # run backend + frontend
make test             # run all tests
make test-backend     # pytest only
make test-frontend    # vitest only
make lint             # lint everything
make lint-annotations # validate annotation frontmatter
make new-panel name=X # scaffold a new panel
make build            # production frontend build
```

### Backend

- Python 3.12+, managed with `uv`
- FastAPI with async endpoints
- Tests: `pytest` + `hypothesis` for property-based testing
- Lint: `ruff`

### Frontend

- Node 22+, React 19, TypeScript, Vite
- Animation: Framer Motion (zoom transitions, particles)
- Charts: Visx with CSS transitions
- State: Zustand (multiple small stores)
- Lint: ESLint

## Submitting a PR

1. Fork and create a feature branch
2. Make your changes
3. Run `make test && make lint`
4. For annotations, also run `make lint-annotations`
5. Write a clear PR description explaining what and why
6. For panels, include a screenshot or recording

## Code of Conduct

Be respectful. Help each other learn. This is an educational tool -- accuracy and clarity matter more than cleverness.

## Annotation Accuracy

Annotations that explain vLLM/llm-d internals must be accurate. Include `references` pointing to the source files you're explaining. Reviewers will verify claims against the referenced code. If you're unsure about a detail, say so in the annotation -- "likely" is better than wrong.
