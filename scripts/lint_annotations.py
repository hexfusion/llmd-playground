#!/usr/bin/env python3
"""Validate annotation markdown files have correct frontmatter."""

import re
import sys
from pathlib import Path

VALID_TRIGGERS = {"on_enter", "on_hover", "on_click", "manual"}
VALID_DIFFICULTIES = {"beginner", "intermediate", "advanced"}

VALID_COMPONENTS = {
    # Level 0
    "cluster.gateway", "cluster.epp", "cluster.envoy", "cluster.pod", "cluster.sidecar",
    # Level 1
    "epp.filter", "epp.score", "epp.pick", "epp.pd_decider",
    # Level 2
    "engine.api_server", "engine.preprocessor", "engine.scheduler",
    "engine.model_runner", "engine.sampler", "engine.detokenizer", "engine.kv_cache",
    # Level 3
    "layer.rmsnorm", "layer.attention", "layer.qkv_projection",
    "layer.rope", "layer.ffn", "layer.residual",
    # Level 4
    "attention.qk_dot", "attention.softmax", "attention.weighted_v",
    "attention.kv_cache_lookup",
    # Panels
    "panel.tokenizer", "panel.sampler",
    "scheduler.iteration", "scheduler.token_budget", "scheduler.running_requests",
}

FRONTMATTER_RE = re.compile(r"^---\s*\n(.*?)\n---\s*\n", re.DOTALL)


def parse_frontmatter(text: str) -> dict[str, str]:
    match = FRONTMATTER_RE.match(text)
    if not match:
        return {}
    result = {}
    for line in match.group(1).split("\n"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if ":" in line:
            key, _, value = line.partition(":")
            value = value.strip().strip('"').strip("'")
            # Handle YAML lists
            if value.startswith("[") and value.endswith("]"):
                value = value  # keep as string for simple validation
            result[key.strip()] = value
    return result


def lint_file(path: Path) -> list[str]:
    errors = []
    text = path.read_text()

    if not FRONTMATTER_RE.match(text):
        errors.append(f"{path}: missing YAML frontmatter (must start with ---)")
        return errors

    fm = parse_frontmatter(text)

    if "component" not in fm:
        errors.append(f"{path}: missing required field 'component'")
    elif fm["component"] not in VALID_COMPONENTS:
        errors.append(f"{path}: unknown component '{fm['component']}'. See annotations/schema.md")

    if "trigger" in fm and fm["trigger"] not in VALID_TRIGGERS:
        errors.append(f"{path}: invalid trigger '{fm['trigger']}'. Must be one of: {VALID_TRIGGERS}")

    if "difficulty" in fm and fm["difficulty"] not in VALID_DIFFICULTIES:
        errors.append(f"{path}: invalid difficulty '{fm['difficulty']}'. Must be one of: {VALID_DIFFICULTIES}")

    # Check body has content
    body = FRONTMATTER_RE.sub("", text).strip()
    if not body:
        errors.append(f"{path}: annotation body is empty")

    return errors


def main():
    if len(sys.argv) < 2:
        print("Usage: lint_annotations.py <annotations_dir>")
        sys.exit(1)

    annotations_dir = Path(sys.argv[1])
    if not annotations_dir.exists():
        print(f"Directory not found: {annotations_dir}")
        sys.exit(1)

    md_files = list(annotations_dir.rglob("*.md"))
    # Skip schema.md
    md_files = [f for f in md_files if f.name != "schema.md"]

    if not md_files:
        print("No annotation files found.")
        sys.exit(0)

    all_errors = []
    for path in sorted(md_files):
        errors = lint_file(path)
        all_errors.extend(errors)

    if all_errors:
        for err in all_errors:
            print(f"ERROR: {err}")
        print(f"\n{len(all_errors)} error(s) in {len(md_files)} file(s)")
        sys.exit(1)
    else:
        print(f"OK: {len(md_files)} annotation(s) validated")
        sys.exit(0)


if __name__ == "__main__":
    main()
