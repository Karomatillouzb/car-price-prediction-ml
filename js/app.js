const API_BASE =
    "http://3.25.67.121:8080";

const form = document.getElementById("car-form");
const errorBox = document.getElementById("error-box");
const loading = document.getElementById("loading");
const resultBox = document.getElementById("result");
const priceEl = document.getElementById("price");
const brandSelect = document.getElementById("brand");
const heroVisual = document.getElementById("hero-visual");
const heroCarName = document.getElementById("hero-car-name");
const currentYear = new Date().getFullYear();

// Keep the existing display conversion used by the original frontend.
const INR_TO_USD = 92.93;

const allowed = {
    fuel: ["Petrol", "Diesel", "CNG", "LPG", "Electric"],
    seller_type: ["Individual", "Dealer", "Trustmark Dealer"],
    transmission: ["Manual", "Automatic"],
    owner: [
        "First Owner",
        "Second Owner",
        "Third Owner",
        "Fourth & Above Owner",
        "Test Drive Car"
    ]
};

// The featured BMW artwork remains cinematic while the selected brand is
// reflected in the hero status label for a connected experience.
function setHeroForBrand(brand) {
    const name = (brand || "").trim();
    heroCarName.textContent = name
        ? `${name.toUpperCase()} / SELECTED FOR VALUATION`
        : "BMW M PERFORMANCE / FEATURED";
    heroVisual.dataset.selectedBrand = name || "BMW";
}

// Load the available brands from the existing prediction API.
async function loadOptions() {
    try {
        const response = await fetch(`${API_BASE}/options`);
        if (!response.ok) {
            throw new Error("Could not load car brands from the API.");
        }

        const options = await response.json();
        brandSelect.replaceChildren(new Option("Select brand", ""));

        (options.brand || []).forEach((brand) => {
            if (brand !== "Other") {
                brandSelect.add(new Option(brand, brand));
            }
        });

        if ((options.brand || []).includes("Other")) {
            brandSelect.add(new Option("Other", "Other"));
        }
    } catch (error) {
        brandSelect.replaceChildren(new Option("Brand list unavailable", ""));
        showErrors([
            `${error.message} Please check the API connection.`
        ]);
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

    if (
        !yearRaw ||
        !Number.isInteger(data.year) ||
        data.year < 1990 ||
        data.year > currentYear
    ) {
        errors.push(`Manufacturing year must be between 1990 and ${currentYear}.`);
    }

    if (
        !kmRaw ||
        !Number.isFinite(data.km_driven) ||
        data.km_driven < 0 ||
        data.km_driven > 1000000
    ) {
        errors.push("Kilometers driven must be between 0 and 1,000,000.");
    }

    if (!data.brand) {
        errors.push("Please select a car brand.");
    }

    Object.entries(allowed).forEach(([key, values]) => {
        if (!values.includes(data[key])) {
            errors.push(`Please select a valid ${key.replace("_", " ")}.`);
        }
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
    const submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = active;
    submitButton.querySelector("span:first-child").textContent = active
        ? "Calculating estimate..."
        : "Calculate estimated price";
}

async function requestPrediction(data) {
    const response = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    });

    const output = await response.json();
    if (!response.ok) {
        throw new Error(
            output.errors?.join(" ") ||
            output.message ||
            `Server error (${response.status}).`
        );
    }
    return output;
}

function showResult(output) {
    const priceInINR = Number(output.predicted_price);
    if (!Number.isFinite(priceInINR)) {
        throw new Error("The API returned an invalid price.");
    }

    // API returns INR; preserve the original UI's USD display conversion.
    const priceInUSD = priceInINR / INR_TO_USD;
    priceEl.textContent = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }).format(priceInUSD);

    document.getElementById("price-note").textContent =
        "Estimated price in US Dollars (USD), converted from the API result in INR.";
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
        const output = await requestPrediction(data);
        if (output.status !== "success") {
            throw new Error(output.message || "Prediction failed.");
        }
        showResult(output);
    } catch (error) {
        showErrors([
            error.message || "Could not connect to the prediction API."
        ]);
    } finally {
        setLoading(false);
    }
});

function metricNumber(value, digits = 3) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(digits) : "—";
}

// Count values up only when the statistics section enters the viewport.
function animateMetric(element, target, digits = 3, duration = 1350) {
    if (!element || !Number.isFinite(Number(target))) {
        if (element) element.textContent = "—";
        return;
    }

    const finalValue = Number(target);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
        element.textContent = digits === 0
            ? Math.round(finalValue).toLocaleString("en-US")
            : finalValue.toFixed(digits);
        return;
    }

    const startTime = performance.now();
    const render = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = finalValue * eased;

        element.textContent = digits === 0
            ? Math.round(current).toLocaleString("en-US")
            : current.toFixed(digits);

        if (progress < 1) window.requestAnimationFrame(render);
    };

    element.textContent = digits === 0 ? "0" : (0).toFixed(digits);
    window.requestAnimationFrame(render);
}

let liveStatistics = null;
let statisticsAnimationStarted = false;

function animateStatistics() {
    if (!liveStatistics || statisticsAnimationStarted) return;
    statisticsAnimationStarted = true;

    const { trainR2, testR2, mae, rmse, trainingRows, testingRows } = liveStatistics;

    animateMetric(document.getElementById("test-r2"), testR2, 3);
    animateMetric(document.getElementById("test-mae"), mae, 3);
    animateMetric(document.getElementById("test-rmse"), rmse, 3);
    animateMetric(document.getElementById("rows-count"), trainingRows, 0);
    animateMetric(document.getElementById("train-r2"), trainR2, 3);
    animateMetric(document.getElementById("test-r2-bar-label"), testR2, 3);

    const gaugePath = document.getElementById("test-r2-gauge-path");
    if (gaugePath && Number.isFinite(testR2)) {
        const gaugeScore = Math.max(0, Math.min(1, testR2));
        gaugePath.style.strokeDashoffset = String(308 * (1 - gaugeScore));
    }

    const trainBar = document.getElementById("train-r2-bar");
    const testBar = document.getElementById("test-r2-bar");
    if (trainBar && Number.isFinite(trainR2)) {
        trainBar.style.width = `${Math.max(0, Math.min(100, trainR2 * 100))}%`;
    }
    if (testBar && Number.isFinite(testR2)) {
        testBar.style.width = `${Math.max(0, Math.min(100, testR2 * 100))}%`;
    }
}

function setupStatisticsAnimation() {
    const section = document.getElementById("statistics");
    if (!section) return;

    if (!("IntersectionObserver" in window)) {
        animateStatistics();
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
            animateStatistics();
            observer.disconnect();
        }
    }, { threshold: 0.18 });

    observer.observe(section);
}

async function loadStatistics() {
    const message = document.getElementById("stats-message");

    try {
        const response = await fetch(`${API_BASE}/statistics`);
        const stats = await response.json();
        if (!response.ok) {
            throw new Error(
                stats.message || "Statistics are not available from the API yet."
            );
        }

        const trainR2 = Number(stats.train_r2);
        const testR2 = Number(stats.test_r2);
        const mae = Number(stats.test_mae ?? stats.test_mae_log);
        const rmse = Number(stats.test_rmse ?? stats.test_rmse_log);
        const trainingRows = Number(stats.training_rows);
        const testingRows = Number(stats.testing_rows);

        liveStatistics = { trainR2, testR2, mae, rmse, trainingRows, testingRows };

        const scale = stats.metric_scale || "log1p(selling_price)";
        document.getElementById("metrics-scale").textContent =
            `MAE and RMSE are reported on the ${scale} scale, not as currency. Training rows: ${Number.isFinite(trainingRows) ? trainingRows.toLocaleString("en-US") : "—"}; testing rows: ${Number.isFinite(testingRows) ? testingRows.toLocaleString("en-US") : "—"}.`;

        setupStatisticsAnimation();
    } catch (error) {
        message.textContent =
            "Live model metrics are temporarily unavailable from the deployed API. No placeholder scores are being shown.";
        message.hidden = false;
        console.error("Statistics API error:", error);
    }
}

function setupRevealAnimations() {
    const revealItems = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
        revealItems.forEach((item) => item.classList.add("is-visible"));
        return;
    }

    const observer = new IntersectionObserver((entries, activeObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                activeObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });

    revealItems.forEach((item) => observer.observe(item));
}

brandSelect.addEventListener("change", () => {
    setHeroForBrand(brandSelect.value);
});

document.getElementById("year").max = String(currentYear);
setHeroForBrand("");
setupRevealAnimations();
loadOptions();
loadStatistics();


// Cinematic startup + scroll-linked hanging spider.
// Decorative motion only: prediction form and API requests remain untouched.
function setupSpiderScrollEffects() {
    const progressBar = document.getElementById("scroll-progress-bar");
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scheduled = false;

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    const update = () => {
        scheduled = false;
        const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
        const pageProgress = clamp(window.scrollY / maxScroll, 0, 1);
        if (progressBar) progressBar.style.transform = `scaleX(${pageProgress})`;

        // The logo spider stays attached to its web; the thread lengthens with scrolling.
        const maxSpiderDrop = Math.min(450, window.innerHeight * 0.62);
        const spiderDrop = reduceMotion ? 0 : pageProgress * maxSpiderDrop;
        root.style.setProperty("--spider-drop", `${Math.round(spiderDrop)}px`);

    };

    const requestUpdate = () => {
        if (!scheduled) {
            scheduled = true;
            window.requestAnimationFrame(update);
        }
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    update();
}

// Keep the header navigation synchronized with the section currently in view.
// This is scroll-position based (rather than a one-time active class), so it also
// works after direct hash navigation, smooth scrolling, resizing, and page restore.
function setupActiveNavigation() {
    const header = document.querySelector(".topbar");
    const sections = Array.from(document.querySelectorAll("main > section[id]"));
    const links = Array.from(document.querySelectorAll(".main-nav .nav-link[data-nav-target]"));

    if (!sections.length || !links.length) return;

    let framePending = false;

    const update = () => {
        framePending = false;
        const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
        const activationLine = headerBottom + Math.min(160, window.innerHeight * 0.24);
        let currentSection = sections[0];

        // The last section remains selected while the footer is in view.
        for (const section of sections) {
            if (section.getBoundingClientRect().top <= activationLine) {
                currentSection = section;
            } else {
                break;
            }
        }

        links.forEach((link) => {
            const isActive = link.dataset.navTarget === currentSection.id;
            link.classList.toggle("active", isActive);
            if (isActive) {
                link.setAttribute("aria-current", "location");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    };

    const scheduleUpdate = () => {
        if (framePending) return;
        framePending = true;
        window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("hashchange", scheduleUpdate);
    window.addEventListener("pageshow", scheduleUpdate);
    links.forEach((link) => link.addEventListener("click", scheduleUpdate));
    update();
}

function startCinematicIntro() {
    const loader = document.getElementById('intro-loader');
    const finish = () => {
        document.body.classList.add('page-ready');
        if (loader) {
            loader.classList.add('is-gone');
            window.setTimeout(() => loader.remove(), 750);
        }
    };
    // Keep the splash brief and avoid delaying the app if assets load slowly.
    window.setTimeout(finish, 1050);
}

setupSpiderScrollEffects();
setupActiveNavigation();
startCinematicIntro();
