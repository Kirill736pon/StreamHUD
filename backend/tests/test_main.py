from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_login_validation():

    response = client.post("/api/auth/login", json={"username": "", "password": ""})
    assert response.status_code in [400, 401, 422] 