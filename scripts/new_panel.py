#!/usr/bin/env python3
"""Scaffold a new panel for llmd-playground."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).parent.parent


def to_pascal(name: str) -> str:
    return "".join(word.capitalize() for word in re.split(r"[-_]", name))


def to_snake(name: str) -> str:
    return name.replace("-", "_")


def create_panel(name: str) -> None:
    pascal = to_pascal(name)
    snake = to_snake(name)
    panel_dir = ROOT / "frontend" / "src" / "panels" / name

    if panel_dir.exists():
        print(f"ERROR: Panel directory already exists: {panel_dir}")
        sys.exit(1)

    panel_dir.mkdir(parents=True)

    # Panel component
    (panel_dir / f"{pascal}Panel.tsx").write_text(f"""import {{ use{pascal}Store }} from './use{pascal}Store';

export function {pascal}Panel() {{
  const {{ data }} = use{pascal}Store();

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">{pascal}</h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="text-slate-500 text-sm italic py-8 text-center">
          {pascal} panel -- replace this with your visualization
        </div>
      </div>
    </div>
  );
}}
""")

    # Store
    (panel_dir / f"use{pascal}Store.ts").write_text(f"""import {{ create }} from 'zustand';

interface {pascal}State {{
  data: unknown;
  setData: (data: unknown) => void;
}}

export const use{pascal}Store = create<{pascal}State>((set) => ({{
  data: null,
  setData: (data) => set({{ data }}),
}}));
""")

    # Backend hook placeholder
    hook_dir = ROOT / "backend" / "llmd_playground" / "hooks"
    hook_dir.mkdir(parents=True, exist_ok=True)
    (hook_dir / "__init__.py").touch()
    (hook_dir / f"{snake}.py").write_text(f'''"""Hook for {pascal} panel events (Phase 2+)."""


class {pascal}Hook:
    """Captures events for the {pascal} visualization.

    This hook will be connected to a running vLLM instance in Phase 2+.
    For now it serves as a placeholder documenting the events this panel needs.
    """

    EVENT_TYPES = [
        # Add event types this panel subscribes to, e.g.:
        # "{snake}.state_update",
    ]

    def __init__(self):
        pass
''')

    # Print registry entry
    print(f"Created panel: {panel_dir}")
    print(f"Created hook:  backend/llmd_playground/hooks/{snake}.py")
    print()
    print("Add to frontend/src/panels/registry.ts:")
    print()
    print(f"  {{")
    print(f"    id: '{name}',")
    print(f"    title: '{pascal}',")
    print(f"    description: 'TODO: describe this panel',")
    print(f"    zoomLevels: [2],")
    print(f"    references: [],")
    print(f"    component: lazy(() => import('./{name}/{pascal}Panel')),")
    print(f"  }},")


def main():
    if len(sys.argv) < 2:
        print("Usage: make new-panel name=<panel-name>")
        print("Example: make new-panel name=speculative-decoding")
        sys.exit(1)

    name = sys.argv[1]
    if not re.match(r"^[a-z][a-z0-9-]*$", name):
        print(f"ERROR: Panel name must be lowercase with hyphens: {name}")
        sys.exit(1)

    create_panel(name)


if __name__ == "__main__":
    main()
