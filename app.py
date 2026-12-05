"""FastAPI backend for the Used Car Price Estimator."""
import json
import pickle
from datetime import date
from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "model"
MODEL_PATH = MODEL_DIR / "model.pkl"
METRICS_PATH = Path(__file__).resolve().parent / "model" / "metrics.json"
CURRENT_YEAR = date.today().year

FuelType = Literal["Petrol", "Diesel", "CNG", "LPG", "Electric"]
SellerType = Literal["Individual", "Dealer", "Trustmark Dealer"]
TransmissionType = Literal["Manual", "Automatic"]
OwnerType = Literal["First Owner", "Second Owner", "Third Owner", "Fourth & Above Owner", "Test Drive Car"]

def load_model():
    with open(MODEL_PATH, "rb") as file:
        return pickle.load(file)

def get_known_brands(pipeline):
    try:
        preprocessor = pipeline.named_steps["preprocessor"]
        cat_pipeline = preprocessor.named_transformers_["cat"]
        encoder = cat_pipeline.named_steps["encoder"]
        cat_columns = preprocessor.transformers_[1][2]
        idx = list(cat_columns).index("brand_grouped")
        return sorted(str(brand) for brand in encoder.categories_[idx])
    except (KeyError, ValueError, AttributeError, IndexError):
        return []

model = load_model()
KNOWN_BRANDS = get_known_brands(model)

class CarInput(BaseModel):
    year: int = Field(..., ge=1990, le=CURRENT_YEAR)
    km_driven: float = Field(..., ge=0, le=1_000_000)
    fuel: FuelType
    seller_type: SellerType
    transmission: TransmissionType
    owner: OwnerType
    brand: str = Field(..., min_length=1)

def to_model_frame(car: CarInput) -> pd.DataFrame:
    brands_lower = {brand.lower(): brand for brand in KNOWN_BRANDS}
    brand = brands_lower.get(car.brand.strip().lower(), "Other")
    return pd.DataFrame([{
        "year": car.year,
        "km_driven_log": np.log1p(car.km_driven),
        "fuel": car.fuel,
        "seller_type": car.seller_type,
        "transmission": car.transmission,
        "owner": car.owner,
        "brand_grouped": brand
    }])

app = FastAPI(title="Used Car Price Estimator API", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://karomatillouzb.github.io", "http://127.0.0.1:5500", "http://localhost:5500"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)

@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    errors = [
        f"{'.'.join(str(part) for part in err['loc'] if part != 'body')}: {err['msg']}"
        for err in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"status": "error", "message": "Invalid input", "errors": errors})

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}

@app.get("/options")
def options():
    return {
        "fuel": list(FuelType.__args__),
        "seller_type": list(SellerType.__args__),
        "transmission": list(TransmissionType.__args__),
        "owner": list(OwnerType.__args__),
        "brand": KNOWN_BRANDS,
        "year": {"min": 1990, "max": CURRENT_YEAR}
    }

@app.get("/statistics")
def statistics():
    if not METRICS_PATH.exists():
        return JSONResponse(
            status_code=503,
            content={"message": "metrics.json file not found"}
        )

    with open(METRICS_PATH, "r", encoding="utf-8") as file:
        metrics = json.load(file)

    # Return the metrics exactly as saved; MAE and RMSE are on the log1p scale.
    return {
        "train_r2": metrics["train_r2"],
        "test_r2": metrics["test_r2"],
        "train_mae": metrics["train_mae"],
        "train_rmse": metrics["train_rmse"],
        "test_mae": metrics["test_mae"],
        "test_rmse": metrics["test_rmse"],
        "training_rows": metrics["training_rows"],
        "testing_rows": metrics["testing_rows"],
        "metric_scale": metrics.get("metric_scale", "log1p(selling_price)")
    }

@app.post("/predict")
def predict(car: CarInput):
    try:
        log_price = model.predict(to_model_frame(car))[0]
        price = float(np.expm1(log_price))
    except Exception as exc:
        return JSONResponse(status_code=500, content={"status": "error", "message": f"Prediction failed: {exc}"})
    return {"predicted_price": round(max(price, 0), -3), "currency": "INR", "status": "success"}

@app.get("/")
def index():
    index_file = BASE_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {"message": "API is running. Open /docs to test it."}

for folder in ("js", "assets", "css"):
    folder_path = BASE_DIR / folder
    if folder_path.is_dir():
        app.mount(f"/{folder}", StaticFiles(directory=folder_path), name=folder)

@app.get("/style.css")
def style():
    return FileResponse(BASE_DIR / "css" / "style.css")
