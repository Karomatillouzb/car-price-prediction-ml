"""Quick API tests for the backend (Student 4). Run: python -m pytest test_api.py"""

from fastapi.testclient import TestClient

from app import app

client = TestClient(app)

VALID = {
    "year": 2018,
    "brand": "Toyota",
    "km_driven": 45000,
    "fuel": "Petrol",
    "seller_type": "Individual",
    "transmission": "Manual",
    "owner": "First Owner",
}


def test_health():
    assert client.get("/health").json()["model_loaded"] is True


def test_predict_success():
    res = client.post("/predict", json=VALID)
    body = res.json()
    assert res.status_code == 200
    assert body["status"] == "success"
    assert body["currency"] == "INR"
    assert body["predicted_price"] > 0


def test_predict_with_brand():
    res = client.post("/predict", json={**VALID, "brand": "Toyota"})
    assert res.status_code == 200


def test_invalid_year():
    res = client.post("/predict", json={**VALID, "year": 2100})
    assert res.status_code == 422
    assert res.json()["status"] == "error"


def test_negative_km():
    res = client.post("/predict", json={**VALID, "km_driven": -5})
    assert res.status_code == 422


def test_wrong_fuel():
    res = client.post("/predict", json={**VALID, "fuel": "Water"})
    assert res.status_code == 422


def test_missing_field():
    data = dict(VALID)
    del data["owner"]
    assert client.post("/predict", json=data).status_code == 422
