
# import libraries
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import pickle
import json

from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LinearRegression

from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)


# define project paths
BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "dataset" / "CAR DETAILS FROM CAR DEKHO.csv"
MODEL_PATH = BASE_DIR / "model" / "model.pkl"


# load dataset
df = pd.read_csv(DATASET_PATH)

print("original dataset shape:", df.shape)
print(df.head())


# remove duplicates
print("duplicated rows:", df.duplicated().sum())

df.drop_duplicates(inplace=True)

print("dataset shape after removing duplicates:", df.shape)


# extract car brand
df["brand"] = df["name"].str.split().str[0]


# group rare brands
brand_counts = df["brand"].value_counts()

threshold = 21

rare_brands = brand_counts[brand_counts < threshold].index

df["brand_grouped"] = df["brand"].replace(
    rare_brands,
    "Other"
)

print(df["brand_grouped"].value_counts())


# visualize km driven distribution
plt.figure(figsize=(8, 5))

sns.histplot(
    df["km_driven"],
    bins=30,
    kde=True
)

plt.title("distribution of kilometers driven")
plt.xlabel("kilometers driven")
plt.ylabel("frequency")
plt.tight_layout()
plt.show()


# visualize km driven outliers
plt.figure(figsize=(8, 4))

sns.boxplot(x=df["km_driven"])

plt.title("km driven outliers")
plt.xlabel("kilometers driven")
plt.tight_layout()
plt.show()


# visualize selling price distribution
plt.figure(figsize=(8, 5))

sns.histplot(
    df["selling_price"],
    bins=30,
    kde=True
)

plt.title("distribution of selling price")
plt.xlabel("selling price")
plt.ylabel("frequency")
plt.tight_layout()
plt.show()


# visualize selling price outliers
plt.figure(figsize=(8, 4))

sns.boxplot(x=df["selling_price"])

plt.title("selling price outliers")
plt.xlabel("selling price")
plt.tight_layout()
plt.show()


# visualize grouped brands
plt.figure(figsize=(12, 6))

df["brand_grouped"].value_counts().plot(kind="bar")

plt.title("number of cars by brand")
plt.xlabel("brand")
plt.ylabel("number of cars")
plt.xticks(rotation=45)
plt.tight_layout()
plt.show()




df["selling_price_log"] = np.log1p(df["selling_price"])
df["km_driven_log"] = np.log1p(df["km_driven"])
df.drop("selling_price", axis=1, inplace=True)
df.drop("km_driven", axis=1, inplace=True)


# define features and target
X = df[
    [
        "year",
        "km_driven_log",
        "fuel",
        "seller_type",
        "transmission",
        "owner",
        "brand_grouped"
    ]
]

y = df["selling_price_log"]


# split training and testing data
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42
)

print("training data shape:", X_train.shape)
print("testing data shape:", X_test.shape)


# define numerical and categorical features
numerical_features = [
    "year",
    "km_driven_log"
]

categorical_features = [
    "fuel",
    "seller_type",
    "transmission",
    "owner",
    "brand_grouped"
]


# preprocess numerical features
numeric_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler())
])


# preprocess categorical features
categorical_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore"))
])


# combine preprocessing pipelines
preprocessor = ColumnTransformer([
    ("num", numeric_pipeline, numerical_features),
    ("cat", categorical_pipeline, categorical_features)
])


# create linear regression pipeline
model = Pipeline([
    ("preprocessor", preprocessor),
    ("regressor", LinearRegression())
])


# train model
model.fit(X_train, y_train)

print("linear regression model trained successfully!")


# make predictions
y_train_pred = model.predict(X_train)
y_test_pred = model.predict(X_test)


# calculate training metrics
train_mae = mean_absolute_error(y_train, y_train_pred)

train_rmse = np.sqrt(
    mean_squared_error(y_train, y_train_pred)
)

train_r2 = r2_score(y_train, y_train_pred)


# calculate testing metrics
test_mae = mean_absolute_error(y_test, y_test_pred)

test_rmse = np.sqrt(
    mean_squared_error(y_test, y_test_pred)
)

test_r2 = r2_score(y_test, y_test_pred)


# display model results
print(" model results")

print(f"train mae:  {train_mae:,.2f}")
print(f"train rmse: {train_rmse:,.2f}")
print(f"train r2:   {train_r2:.4f}")


print(f"test mae:   {test_mae:,.2f}")
print(f"test rmse:  {test_rmse:,.2f}")
print(f"test r2:    {test_r2:.4f}")


# visualize actual vs predicted prices
plt.figure(figsize=(8, 6))

plt.scatter(
    y_test,
    y_test_pred,
    alpha=0.5
)

plt.xlabel("actual selling price")
plt.ylabel("predicted selling price")
plt.title("actual vs predicted car prices")

plt.tight_layout()
plt.show()


# save trained model
with open(MODEL_PATH, "wb") as file:
    pickle.dump(model, file)

print("\nmodel saved successfully!")
print("saved location:", MODEL_PATH)

# save real evaluation metrics for the frontend statistics section
METRICS_PATH = MODEL_PATH.parent / "metrics.json"
metrics = {
    "train_mae": float(train_mae),
    "train_rmse": float(train_rmse),
    "train_r2": float(train_r2),
    "test_mae": float(test_mae),
    "test_rmse": float(test_rmse),
    "test_r2": float(test_r2),
    "training_rows": int(len(X_train)),
    "testing_rows": int(len(X_test)),
    "metric_scale": "log1p(selling_price)"
}
with open(METRICS_PATH, "w", encoding="utf-8") as file:
    json.dump(metrics, file, indent=4)

print("metrics saved successfully:", METRICS_PATH)
