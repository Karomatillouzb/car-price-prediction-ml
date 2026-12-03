const API_BASE = "https://ca-81f2327bc2ae4c079ab6ad611ebb8c79.ecs.ap-southeast-2.on.aws";

const form = document.getElementById("car-form");
const errorBox = document.getElementById("error-box");
const loading = document.getElementById("loading");
const resultBox = document.getElementById("result");
const priceEl = document.getElementById("price");
const brandSelect = document.getElementById("brand");
const heroVisual = document.getElementById("hero-visual");
const heroCarName = document.getElementById("hero-car-name");
const currentYear = new Date().getFullYear();

const allowed = {
  fuel: ["Petrol", "Diesel", "CNG", "LPG", "Electric"],
  seller_type: ["Individual", "Dealer", "Trustmark Dealer"],
  transmission: ["Manual", "Automatic"],
  owner: ["First Owner", "Second Owner", "Third Owner", "Fourth & Above Owner", "Test Drive Car"]
};

// Brand-specific hero photos; unknown brands use the general car image.
const brandImages = {
  bmw: "photo-1555215695-3004980ad54e",
  audi: "photo-1606664515524-ed2f786a0bd6",
  mercedes: "photo-1618843479313-40f8afb4b4d8",
  "mercedes-benz": "photo-1618843479313-40f8afb4b4d8",
  toyota: "photo-1621007947382-bb3c3994e3fb",
  honda: "photo-1594070319944-7c0cbebb6f58",
  volkswagen: "photo-1549317661-bd32c8ce0db2",
  ford: "photo-1492144534655-ae79c964c9d7",
  hyundai: "photo-1609521263047-f8f205293f24",
  kia: "photo-1609521263047-f8f205293f24",
  tesla: "photo-1560958089-b8a1929cea89",
  skoda: "photo-1549317661-bd32c8ce0db2",
  renault: "photo-1492144534655-ae79c964c9d7",
  nissan: "photo-1519641471654-76ce0107ad1b",
  mahindra: "photo-1519641471654-76ce0107ad1b",
  maruti: "photo-1492144534655-ae79c964c9d7"
};
const defaultCarImage = "photo-1492144534655-ae79c964c9d7";

function setHeroForBrand(brand) {
  const cleanBrand = (brand || "").trim();
  const key = cleanBrand.toLowerCase();
  const imageId = brandImages[key] || defaultCarImage;
  const imageUrl = `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=1600&q=85`;
  heroVisual.style.backgroundImage =
    `linear-gradient(90deg,rgba(7,14,21,.10),rgba(7,14,21,.12)),url("${imageUrl}")`;
  heroCarName.textContent = cleanBrand ? `${cleanBrand.toUpperCase()} SELECTED` : "YOUR NEXT CAR";
}

async function loadOptions() {
  try {
    const response = await fetch(`${API_BASE}/options`);
    if (!response.ok) throw new Error("Could not load car brands from the API.");
    const options = await response.json();
    brandSelect.replaceChildren(new Option("Select brand", ""));
    (options.brand || []).forEach((brand) => {
      if (brand === "Other") return;
      brandSelect.add(new Option(brand, brand));
    });
    if ((options.brand || []).includes("Other")) brandSelect.add(new Option("Other", "Other"));
  } catch (error) {
    brandSelect.replaceChildren(new Option("Brand list unavailable", ""));
    showErrors([`${error.message} Please check the API connection.`]);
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
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    errorBox.appendChild(paragraph);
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
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) {
    const detail = result.errors?.join(" ") || result.message || `Server error (${response.status}).`;
    throw new Error(detail);
  }
  return result;
}

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}
function showResult(result) {
  const amount = Number(result.predicted_price);
  if (!Number.isFinite(amount)) throw new Error("The API returned an invalid price.");
  priceEl.textContent = formatINR(amount);
  document.getElementById("price-note").textContent =
    "Estimated in Indian Rupees (INR), matching the original training dataset.";
  resultBox.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();
  resultBox.hidden = true;
  const data = readFormData();
  const errors = validate(data);
  if (errors.length) {
    showErrors(errors);
    return;
  }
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

function metricNumber(value, digits = 3) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : "—";
}
function metricValue(stats, preferredKey, fallbackKey) {
  return stats[preferredKey] ?? stats[fallbackKey];
}
async function loadStatistics() {
  const message = document.getElementById("stats-message");
  try {
    const response = await fetch(`${API_BASE}/statistics`);
    const stats = await response.json();
    if (!response.ok) throw new Error(stats.message || "Statistics are not available from the API yet.");

    // The saved metrics use the log1p target scale, not INR.
    const trainR2 = Number(stats.train_r2);
    const testR2 = Number(stats.test_r2);
    const testMae = metricValue(stats, "test_mae", "test_mae_log");
    const testRmse = metricValue(stats, "test_rmse", "test_rmse_log");
    document.getElementById("test-r2").textContent = metricNumber(testR2);
    document.getElementById("test-mae").textContent = metricNumber(testMae);
    document.getElementById("test-rmse").textContent = metricNumber(testRmse);
    document.getElementById("rows-count").textContent =
      Number(stats.training_rows).toLocaleString("en-US");
    document.getElementById("train-r2").textContent = metricNumber(trainR2);
    document.getElementById("test-r2-bar-label").textContent = metricNumber(testR2);
    document.getElementById("train-r2-bar").style.width =
      `${Math.max(0, Math.min(100, trainR2 * 100))}%`;
    document.getElementById("test-r2-bar").style.width =
      `${Math.max(0, Math.min(100, testR2 * 100))}%`;
    document.getElementById("metrics-scale").textContent =
      `MAE and RMSE are reported on the log1p(selling_price) scale. Training rows: ${Number(stats.training_rows).toLocaleString("en-US")}; testing rows: ${Number(stats.testing_rows).toLocaleString("en-US")}.`;
  } catch (error) {
    message.textContent = `${error.message} The backend statistics route may need to be updated and redeployed.`;
    message.hidden = false;
  }
}

brandSelect.addEventListener("change", () => setHeroForBrand(brandSelect.value));
document.getElementById("year").max = String(currentYear);
setHeroForBrand("");
loadOptions();
loadStatistics();
