# Convenience commands. Run `make help` for the list.
COMPOSE_DEV  = docker compose -f compose.yml -f compose.dev.yml
COMPOSE_PROD = docker compose -f compose.yml -f compose.prod.yml

.DEFAULT_GOAL := help
.PHONY: help dev dev-down dev-logs db-shell test test-backend test-frontend lint format typecheck build-prod up-prod down-prod backend-local frontend-local

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

dev: ## Start db, backend (hot reload) and frontend (TanStack Start, SSR) in Docker
	$(COMPOSE_DEV) up --build

dev-down: ## Stop the development stack
	$(COMPOSE_DEV) down

dev-logs: ## Follow development logs
	$(COMPOSE_DEV) logs -f

db-shell: ## Open a psql shell in the database container
	$(COMPOSE_DEV) exec db psql -U $${POSTGRES_USER:-app} -d $${POSTGRES_DB:-app}

test: test-backend test-frontend ## Run all tests

test-backend: ## Run backend tests (pytest)
	cd backend && uv run pytest

test-frontend: ## Run frontend tests (Vitest)
	cd frontend && npm test

lint: ## Lint and format-check both projects
	cd backend && uv run ruff check . && uv run ruff format --check .
	cd frontend && npm run lint && npm run format:check

format: ## Auto-format both projects
	cd backend && uv run ruff format . && uv run ruff check --fix .
	cd frontend && npm run format

typecheck: ## Type-check backend (mypy) and frontend (tsc)
	cd backend && uv run mypy
	cd frontend && npm run typecheck

build-prod: ## Build production images
	$(COMPOSE_PROD) build

up-prod: ## Start the production-like stack (requires .env)
	$(COMPOSE_PROD) up -d

down-prod: ## Stop the production-like stack
	$(COMPOSE_PROD) down

backend-local: ## Run the backend on the host (db still in Docker)
	$(COMPOSE_DEV) up -d db
	cd backend && uv run uvicorn app.main:app --reload --port 8000

frontend-local: ## Run the frontend dev server on the host
	cd frontend && npm install && npm run dev
