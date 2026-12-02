// ===== script.js — Student 2: validation + API requests =====
// Tolko logika: chitaem formu -> validiruem -> otpravlyaem na API -> pokazyvaem rezultat.
// Dizajna/animatsij zdes net.
//
// Nuzhnye id v index.html:
//   forma: car-form | polya: year, km_driven, fuel, seller_type, transmission, owner
//   bloki: error-box, loading, result, price

// Adres backenda (uznat u Student 4). Posle deploya zamenit na Render URL.
const API_URL = "https://ca-81f2327bc2ae4c079ab6ad611ebb8c79.ecs.ap-southeast-2.on.aws/predict";

// ---- Elementy stranitsy ----
const form = document.getElementById("car-form");
const errorBox = document.getElementById("error-box");
const loading = document.getElementById("loading");
const resultBox = document.getElementById("result");
const priceEl = document.getElementById("price");

// ---- Dopustimye znacheniya (kak v dataset CarDekho) ----
const FUELS = ["Petrol", "Diesel", "CNG", "LPG", "Electric"];
const SELLERS = ["Individual", "Dealer", "Trustmark Dealer"];
const TRANSMISSIONS = ["Manual", "Automatic"];
const OWNERS = [
  "First Owner",
  "Second Owner",
  "Third Owner",
  "Fourth & Above Owner",
  "Test Drive Car",
];

const MIN_YEAR = 1990;
const MAX_KM = 1000000;
const CURRENT_YEAR = new Date().getFullYear();

// 1) Chitaem dannye iz formy
function readFormData() {
  return {
    year: Number(document.getElementById("year").value),
    km_driven: Number(document.getElementById("km_driven").value),
    fuel: document.getElementById("fuel").value,
    seller_type: document.getElementById("seller_type").value,
    transmission: document.getElementById("transmission").value,
    owner: document.getElementById("owner").value,
  };
}

// 2) Validatsiya: vozvrashaet spisok oshibok (pustoj spisok = vse horosho)
function validate(data) {
  const errors = [];
  const yearRaw = document.getElementById("year").value;
  const kmRaw = document.getElementById("km_driven").value;

  // Year
  if (yearRaw === "") {
    errors.push("Manufacturing year is required.");
  } else if (!Number.isInteger(data.year)) {
    errors.push("Year must be a whole number.");
  } else if (data.year < MIN_YEAR || data.year > CURRENT_YEAR) {
    errors.push(`Year must be between ${MIN_YEAR} and ${CURRENT_YEAR}.`);
  }

  // Kilometers
  if (kmRaw === "" || Number.isNaN(data.km_driven)) {
    errors.push("Kilometers driven is required.");
  } else if (data.km_driven < 0) {
    errors.push("Kilometers cannot be negative.");
  } else if (data.km_driven > MAX_KM) {
    errors.push("Kilometers value is too large (max 1,000,000).");
  }

  // Dropdowns
  if (!FUELS.includes(data.fuel)) errors.push("Please select a fuel type.");
  if (!SELLERS.includes(data.seller_type)) errors.push("Please select a seller type.");
  if (!TRANSMISSIONS.includes(data.transmission)) errors.push("Please select a transmission.");
  if (!OWNERS.includes(data.owner)) errors.push("Please select number of previous owners.");

  return errors;
}

// 3) Pokaz / skrytie oshibok i loading (tolko vkl/vykl blokov)
function showErrors(messages) {
  errorBox.innerHTML = messages.map((m) => `<p>${m}</p>`).join("");
  errorBox.hidden = false;
}
function clearErrors() {
  errorBox.innerHTML = "";
  errorBox.hidden = true;
}
function setLoading(isLoading) {
  loading.hidden = !isLoading;
  // Blokiruem knopku, chtoby ne otpravlyali zapros dvazhdy
  form.querySelector("button[type='submit']").disabled = isLoading;
}

// 4) Otpravka JSON-zaprosa na backend (POST /predict)
async function requestPrediction(data) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data), // obekt JS -> JSON-stroka
  });

  if (!response.ok) {
    throw new Error(`Server error (${response.status}). Please try again.`);
  }
  return await response.json(); // { predicted_price, currency, status }
}

// 5) Pokazat predskazannuyu tsenu
function showResult(result) {
  const formatted = Number(result.predicted_price).toLocaleString("en-US");
  priceEl.textContent = `₹ ${formatted}`;
  resultBox.hidden = false;
}

// 6) Glavnyj obrabotchik: nazhatie "Predict Price"
form.addEventListener("submit", async (event) => {
  event.preventDefault(); // ne perezagruzhat stranitsu
  clearErrors();
  resultBox.hidden = true;

  const data = readFormData();
  const errors = validate(data);
  if (errors.length > 0) {
    showErrors(errors);
    return; // oshibki est — na server ne otpravlyaem
  }

  setLoading(true);
  try {
    const result = await requestPrediction(data);
    if (result.status !== "success") {
      throw new Error("Prediction failed. Please check your input.");
    }
    showResult(result);
  } catch (err) {
    // server ne otvechaet ili oshibka API
    showErrors([err.message || "Could not connect to the server."]);
  } finally {
    setLoading(false); // vsegda vyklyuchaem loading
  }
});

const INR_TO_USD = 1 / 92.5; // misol uchun, kursni yangilash kerak

const priceUSD = predictedPrice * INR_TO_USD;

const formattedPrice = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
}).format(priceUSD);