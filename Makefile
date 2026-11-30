.PHONY: dev-backend dev-sample-api dev-frontend test lint

dev-backend:
	cd backend && ALLOW_LOCAL_TARGETS=true uvicorn app.main:app --reload --port 8000

dev-sample-api:
	uvicorn examples.sample_api.main:app --reload --port 8001

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && ALLOW_LOCAL_TARGETS=false pytest -o pythonpath=. -v

lint:
	cd backend && ruff check app/
