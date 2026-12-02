"""Backend API for the Used Car Price Estimator (Student 4).

Run locally:
    uvicorn app:app --reload

Endpoints:
    GET  /          -> serves index.html (frontend)
    GET  /health    -> API and model status
    GET  /options   -> allowed values for dropdowns
    POST /predict   -> predicted price in INR
    GET  /docs      -> interactive Swagger docs (for testing)
"""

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
MODEL_PATH = BASE_DIR / "model" / "model.pkl"
CURRENT_YEAR = date.today().year

FuelType = Literal["Petrol", "Diesel", "CNG", "LPG", "Electric"]
SellerType = Literal["Individual", "Dealer", "Trustmark Dealer"]
TransmissionType = Literal["Manual", "Automatic"]
OwnerType = Literal[
    "First Owner",
    "Second Owner",
    "Third Owner",
    "Fourth & Above Owner",
    "Test Drive Car",
]


def load_model():
    """Load the full sklearn pipeline (preprocessing + LinearRegression)."""
    with open(MODEL_PATH, "rb") as file:
        return pickle.load(file)


def get_known_brands(pipeline) -> list[str]:
    """Read brand categories the model was trained on from the OneHotEncoder."""
    try:
        preprocessor = pipeline.named_steps["preprocessor"]
        cat_pipeline = preprocessor.named_transformers_["cat"]
        encoder = cat_pipeline.named_steps["encoder"]
        cat_columns = preprocessor.transformers_[1][2]
        idx = list(cat_columns).index("brand_grouped")
        return sorted(str(b) for b in encoder.categories_[idx])
    except (KeyError, ValueError, AttributeError, IndexError):
        return []


model = load_model()
KNOWN_BRANDS = get_known_brands(model)


class CarInput(BaseModel):
    """Request body. Must match the API contract with the frontend."""

    year: int = Field(..., ge=1990, le=CURRENT_YEAR, examples=[2018])
    km_driven: float = Field(..., ge=0, le=1_000_000, examples=[45000])
    fuel: FuelType = Field(..., examples=["Petrol"])
    seller_type: SellerType = Field(..., examples=["Individual"])
    transmission: TransmissionType = Field(..., examples=["Manual"])
    owner: OwnerType = Field(..., examples=["First Owner"])
    brand: str | None = Field(None, examples=["Maruti"])


def to_model_frame(car: CarInput) -> pd.DataFrame:
    """Apply the same feature engineering as model/model.py."""
    brands_lower = {b.lower(): b for b in KNOWN_BRANDS}
    brand = brands_lower.get((car.brand or "").strip().lower(), "Other")
    return pd.DataFrame(
        [
            {
                "year": car.year,
                "km_driven_log": np.log1p(car.km_driven),
                "fuel": car.fuel,
                "seller_type": car.seller_type,
                "transmission": car.transmission,
                "owner": car.owner,
                "brand_grouped": brand,
            }
        ]
    )


app = FastAPI(title="Used Car Price Estimator API", version="1.0.0")

# Allow the frontend to call the API from another origin (GitHub Pages, Live Server).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://karomatillouzb.github.io"
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    """Return validation errors in the same JSON shape as other responses."""
    errors = [
        f"{'.'.join(str(p) for p in err['loc'] if p != 'body')}: {err['msg']}"
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"status": "error", "message": "Invalid input", "errors": errors},
    )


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
        "year": {"min": 1990, "max": CURRENT_YEAR},
    }


@app.post("/predict")
def predict(car: CarInput):
    try:
        log_price = model.predict(to_model_frame(car))[0]
        price = float(np.expm1(log_price))  # model predicts log1p(price)
    except Exception as exc:  # noqa: BLE001 - any model failure -> 500 JSON
        return JSONResponse(
            status_code=500,
            content={"status": "error", "message": f"Prediction failed: {exc}"},
        )
    return {
        "predicted_price": round(max(price, 0), -3),
        "currency": "INR",
        "status": "success",
    }


# Serve frontend files (index.html, style.css, js/, assets/) from the repo root.
@app.get("/")
def index():
    index_file = BASE_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {"message": "API is running. Open /docs to test it."}


for folder in ("js", "assets"):
    if (BASE_DIR / folder).is_dir():
        app.mount(f"/{folder}", StaticFiles(directory=BASE_DIR / folder), name=folder)


@app.get("/style.css")
def style():
    return FileResponse(BASE_DIR / "style.css")
