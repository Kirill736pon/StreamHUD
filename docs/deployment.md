# Deployment Notes

The current MVP is primarily designed for local development and course demonstration.

## Backend

Detailed backend VM deployment notes are available in:

```text
backend/DEPLOY.md
```

The backend can be run locally with:

```bash
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --reload --port 8002
```

For a VM/demo environment, use a public host/port only with sanitized demo data and no real credentials.

## Frontend

The frontend can be built with:

```bash
cd frontend
npm install
npm run build
```

Preview build locally:

```bash
npm run preview
```

## Environment configuration

Frontend API URL is configured through:

```text
frontend/.env.local
```

Example:

```env
VITE_API_URL=http://127.0.0.1:8002
```

Do not commit real `.env` files.

## Public demo rules

Public deployments, screenshots, API examples, and videos should use only sanitized demo/test data.

Do not publish:

- real customer data;
- credentials;
- private recording links;
- unnecessary personal data;
- confidential customer materials;
- non-redistributable assets.
