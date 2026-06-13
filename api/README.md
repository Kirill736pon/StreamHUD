# API Artifacts

This folder stores public API/interface artifacts for StreamHUD.

Current API documentation:

- `docs/api.md` - human-readable API overview;
- `api/http-examples.md` - example HTTP requests;
- FastAPI Swagger UI - available locally when backend is running.

Local Swagger UI:

```text
http://127.0.0.1:8002/docs
```

When the API stabilizes, export the OpenAPI specification from FastAPI and store it here as:

```text
api/openapi.json
```

or:

```text
api/openapi.yaml
```
