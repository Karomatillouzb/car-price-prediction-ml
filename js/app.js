const API_BASE = "https://ca-81f2327bc2ae4c079ab6ad611ebb8c79.ecs.ap-southeast-2.on.aws";

// Approximate fixed conversion. Update this when the exchange rate changes.
const INR_PER_USD = 83.5;
const form = document.getElementById("car-form");
const errorBox = document.getElementById("error-box");
const loading = document.getElementById("loading");
const resultBox = document.getElementById("result");
const priceEl = document.getElementById("price");
const brandSelect = document.getElementById("brand");

const currentYear = new Date().getFullYear();
const allowed = {
  fuel: ["Petrol", "Diesel", "CNG", "LPG", "Electric"],
  seller_type: ["Individual", "Dealer", "Trustmark Dealer"],
  transmission: ["Manual", "Automatic"],
  owner: ["First Owner", "Second Owner", "Third Owner", "Fourth & Above Owner", "Test Drive Car"]
};

async function loadOptions() {
  try {
    const response = await fetch(`${API_BASE}/options`);
    if (!response.ok) throw new Error("Could not load form options.");
    const options = await response.json();
    brandSelect.innerHTML = '<option value="">Select brand</option>';
    (options.brand || []).forEach((brand) => {
      if (brand === "Other") return;
      const option = document.createElement("option");
      option.value = brand;
      option.textContent = brand;
      brandSelect.appendChild(option);
    });
    const other = document.createElement("option");
    other.value = "Other";
    other.textContent = "Other";
    brandSelect.appendChild(other);
  } catch (error) {
    brandSelect.innerHTML = '<option value="">Brand list unavailable</option>';
    showErrors([`${error.message} You can still check the API connection.`]);
  }
}

function readFormData() {
  return {
    year: Number(document.getElementById("year").value),
    brand: brandSelect.value,
    km_driven: Number(document.getElementById("km_driven").value),
    fuel: document.getElementById("fuel").value,
    seller_type: document.getElementById("seller_type").value,
    transmission: document.getElementById("transmission").value,
    owner: document.getElementById("owner").value
  };
}

function validate(data) {
  const errors = [];
  const yearRaw = document.getElementById("year").value.trim();
  const kmRaw = document.getElementById("km_driven").value.trim();

  if (!yearRaw || !Number.isInteger(data.year) || data.year < 1990 || data.year > currentYear) {
    errors.push(`Manufacturing year must be between 1990 and ${currentYear}.`);
  }
  if (!kmRaw || !Number.isFinite(data.km_driven) || data.km_driven < 0 || data.km_driven > 1000000) {
    errors.push("Kilometers driven must be between 0 and 1,000,000.");
  }
  if (!data.brand) errors.push("Please select a car brand.");
  Object.entries(allowed).forEach(([key, values]) => {
    if (!values.includes(data[key])) errors.push(`Please select a valid ${key.replace("_", " ")}.`);
  });
  return errors;
}

function showErrors(messages) {
  errorBox.replaceChildren();
  messages.forEach((message) => {
    const p = document.createElement("p");
    p.textContent = message;
    errorBox.appendChild(p);
  });
  errorBox.hidden = false;
}
function clearErrors() {
  errorBox.replaceChildren();
  errorBox.hidden = true;
}
function setLoading(active) {
  loading.hidden = !active;
  form.querySelector("button[type='submit']").disabled = active;
}

async function requestPrediction(data) {
  const response = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) {
    const detail = result.errors?.join(" ") || result.message || `Server error (${response.status}).`;
    throw new Error(detail);
  }
  return result;
}

function showResult(result) {
  const amount = Number(result.predicted_price);
  if (!Number.isFinite(amount)) throw new Error("The API returned an invalid price.");
  const priceUsd = amount / INR_PER_USD;
  priceEl.textContent = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(priceUsd);
  document.getElementById("price-note").textContent =
    `Approximate conversion from INR at ₹${INR_PER_USD} per USD. Actual exchange rates may differ.`;
  resultBox.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();
  resultBox.hidden = true;
  const data = readFormData();
  const errors = validate(data);
  if (errors.length) return showErrors(errors);

  setLoading(true);
  try {
    const result = await requestPrediction(data);
    if (result.status !== "success") throw new Error(result.message || "Prediction failed.");
    showResult(result);
  } catch (error) {
    showErrors([error.message || "Could not connect to the prediction API."]);
  } finally {
    setLoading(false);
  }
});

function formatUsd(value) {
  if (value === undefined || value === null || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", maximumFractionDigits: 0
  }).format(Number(value) / INR_PER_USD);
}

async function loadStatistics() {
  const message = document.getElementById("stats-message");
  try {
    const response = await fetch(`${API_BASE}/statistics`);
    if (!response.ok) throw new Error("Statistics are not available yet. Retrain the model with the updated model.py file.");
    const stats = await response.json();
    document.getElementById("test-r2").textContent = Number(stats.test_r2).toFixed(3);
    document.getElementById("test-mae").textContent = formatUsd(stats.test_mae_usd);
    document.getElementById("test-rmse").textContent = formatUsd(stats.test_rmse_usd);
    document.getElementById("rows-count").textContent = Number(stats.training_rows).toLocaleString();
    document.getElementById("train-r2").textContent = Number(stats.train_r2).toFixed(3);
    document.getElementById("test-r2-bar-label").textContent = Number(stats.test_r2).toFixed(3);
    document.getElementById("train-r2-bar").style.width = `${Math.max(0, Math.min(100, stats.train_r2 * 100))}%`;
    document.getElementById("test-r2-bar").style.width = `${Math.max(0, Math.min(100, stats.test_r2 * 100))}%`;
    document.getElementById("metrics-scale").textContent =
      `MAE and RMSE are converted to approximate USD. R² is unitless. Training rows: ${Number(stats.training_rows).toLocaleString()}, testing rows: ${Number(stats.testing_rows).toLocaleString()}.`;
  } catch (error) {
    message.textContent = error.message;
    message.hidden = false;
  }
}

loadOptions();
loadStatistics();
