# Annotation Schema

Annotations are markdown files with YAML frontmatter that attach educational callouts to visualization components. When an annotation is active, the visualization can pause, highlight components, and display the markdown content as an overlay.

## Frontmatter Fields

| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `component` | yes | string | Component ID to attach to (see Component IDs below) |
| `trigger` | no | string | When to show: `on_enter`, `on_hover`, `on_click`, `manual`. Default: `manual` |
| `pause` | no | boolean | Pause the animation when this annotation activates. Default: `false` |
| `highlight` | no | string[] | Component IDs to visually highlight when active |
| `order` | no | number | Sort order within a tutorial path (use filename prefix instead if possible) |
| `author` | no | string | Author name |
| `references` | no | string[] | vLLM/llm-d source files this annotation explains |
| `difficulty` | no | string | `beginner`, `intermediate`, `advanced`. Default: `beginner` |

## Component IDs

Level 0 (Cluster):
- `cluster.gateway`
- `cluster.epp`
- `cluster.envoy`
- `cluster.pod`
- `cluster.sidecar`

Level 1 (EPP):
- `epp.filter`
- `epp.score`
- `epp.pick`
- `epp.pd_decider`

Level 2 (vLLM Engine):
- `engine.api_server`
- `engine.preprocessor`
- `engine.scheduler`
- `engine.model_runner`
- `engine.sampler`
- `engine.detokenizer`
- `engine.kv_cache`

Level 3 (Transformer Layer):
- `layer.rmsnorm`
- `layer.attention`
- `layer.qkv_projection`
- `layer.rope`
- `layer.ffn`
- `layer.residual`

Level 4 (Attention):
- `attention.qk_dot`
- `attention.softmax`
- `attention.weighted_v`
- `attention.kv_cache_lookup`

Panels:
- `panel.tokenizer`
- `panel.sampler`
- `scheduler.iteration`
- `scheduler.token_budget`
- `scheduler.running_requests`

## Example

```markdown
---
component: engine.scheduler
trigger: on_enter
pause: true
highlight: [scheduler.token_budget, scheduler.running_requests]
author: Sam Batschelet
references: ["vllm/v1/core/sched/scheduler.py"]
difficulty: beginner
---

# The Scheduler's Decision

Every ~10ms, the vLLM scheduler runs one iteration...
```

## Tutorial Paths

Group annotations into directories to create guided tours:

```
annotations/
  beginner-tour/
    01-what-is-a-token.md
    02-how-tokenization-works.md
    03-what-the-scheduler-does.md
  pd-deep-dive/
    01-why-disaggregate.md
    02-nixl-transfer.md
```

Files are ordered by filename prefix. Each directory is a separate tutorial path.

## Validation

Run `make lint-annotations` to validate all annotation files. The linter checks:
- Required frontmatter fields present
- `component` matches a known component ID
- `trigger` is a valid value
- `difficulty` is a valid value
- Markdown parses without errors
