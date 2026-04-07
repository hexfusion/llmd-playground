.PHONY: setup dev dev-backend dev-frontend build test test-backend test-frontend lint lint-backend lint-frontend lint-annotations clean new-panel deploy

# Development
setup:
	@echo "Checking prerequisites..."
	@command -v uv >/dev/null 2>&1 || { echo "uv not found. Install: curl -LsSf https://astral.sh/uv/install.sh | sh"; exit 1; }
	@command -v node >/dev/null 2>&1 || { echo "Node.js not found. Install Node 22+"; exit 1; }
	@echo "Installing Python dependencies..."
	cd backend && uv sync
	@echo "Installing Node dependencies..."
	cd frontend && npm install
	@echo "Setup complete. Run 'make dev' to start."

dev:
	$(MAKE) -j2 dev-backend dev-frontend

dev-backend:
	cd backend && uv run uvicorn llmd_playground.main:app --reload --port 8000

dev-frontend:
	cd frontend && npm run dev

# Build
build:
	cd frontend && npm run build

# Test
test: test-backend test-frontend

test-backend:
	cd backend && uv run pytest -v

test-frontend:
	cd frontend && npm run test:run

# Lint
lint: lint-backend lint-frontend lint-annotations

lint-backend:
	cd backend && uv run ruff check . && uv run ruff format --check .

lint-frontend:
	cd frontend && npm run lint

lint-annotations:
	@echo "Validating annotation frontmatter..."
	@python3 scripts/lint_annotations.py annotations/

# Clean
clean:
	rm -rf frontend/dist frontend/node_modules backend/.venv

# Panel scaffolding
new-panel:
	@test -n "$(name)" || { echo "Usage: make new-panel name=my-panel"; exit 1; }
	@python3 scripts/new_panel.py $(name)

# Deploy static demo to GitHub Pages
deploy:
	cd frontend && npm run build
	@echo "Deploy frontend/dist/ to GitHub Pages"
