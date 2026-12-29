
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const destinations = {
    Tokyo: {
        emoji: "🗼",
        image: "imgs/map/tokyopic.jpg",
        desc: "Tradition meets modern in Japan’s capital. Discover bright city streets, peaceful gardens, pop-culture districts and unforgettable food.",
        facts: ["🏙️ City life", "🍜 Food", "🚆 Easy transit"],
        long: "Tokyo is a lively mix of modern neighbourhoods and quieter traditional corners. Explore areas such as Asakusa, Shibuya and Ueno, and leave room in your schedule for parks, museums and local food.",
    },
    Kyoto: {
        emoji: "🏯",
        image: "imgs/map/kyotopic.jpg",
        desc: "Where timeless tradition meets ancient culture. Explore temple paths, gardens and historic streets.",
        facts: ["⛩️ Temples", "🍵 Tradition", "🌿 Gardens"],
        long: "Kyoto is known for historic temples, shrines, gardens and traditional streets. Visit respectfully, check opening hours in advance and consider exploring early in the day.",
    },
    Hokkaido: {
        emoji: "❄️",
        image: "imgs/map/hokkaidopic.jpg",
        desc: "Powder snow, scenic landscapes and fresh seafood in Japan’s northern island.",
        facts: ["🏔️ Nature", "⛷️ Snow", "🦀 Seafood"],
        long: "Hokkaido offers wide-open scenery, seasonal flowers, winter snow and regional food. Weather can vary significantly by season, so plan clothing and transport around your travel dates.",
    },
    Nara: {
        emoji: "🦌",
        image: "imgs/map/narapic.jpg",
        desc: "Meet friendly deer among ancient temples and peaceful parks.",
        facts: ["🦌 Nara Park", "🏛️ Heritage", "🌳 Parks"],
        long: "Nara is a historic city with important temples and a large park where deer roam. Follow park guidance and treat the animals calmly and respectfully.",
    },
    Osaka: {
        emoji: "🏮",
        image: "imgs/map/osakapic.jpg",
        desc: "Where historic castles meet lively street food and bustling nightlife.",
        facts: ["🍢 Street food", "🏯 Castle", "🎡 Entertainment"],
        long: "Osaka is famous for its energetic food culture and welcoming atmosphere. Try local favourites, explore its shopping streets and visit Osaka Castle Park.",
    },
};

let selectedDestination = "Tokyo";
const STORAGE_KEY = "japanGuideData";
const STORAGE_VERSION = 2;
let dataLoadNotice = "";
let data = loadData();

const QUEST_REWARDS = {
    daily: { exp: 40, collectible: "💮", name: "Wish blossom" },
    weekly: { exp: 120, collectible: "🎟️", name: "Lucky ticket" },
    special: { exp: 200, collectible: "🗾", name: "Travel journal" },
};

function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getISOWeekKey(date = new Date()) {
    const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - (utcDate.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
    return `${utcDate.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function getQuestState() {
    if (!data.questState || typeof data.questState !== "object") {
        data.questState = { exp: 0, collectibles: [] };
    }

    const state = data.questState;
    state.exp = Number.isFinite(state.exp) ? Math.max(0, state.exp) : 0;
    state.collectibles = Array.isArray(state.collectibles) ? state.collectibles : [];

    const today = getLocalDateKey();
    const thisWeek = getISOWeekKey();

    if (!state.daily || state.daily.period !== today) {
        state.daily = { period: today, saved: false, claimed: false };
    }

    if (!state.weekly || state.weekly.period !== thisWeek) {
        state.weekly = { period: thisWeek, draws: 0, claimed: false };
    }

    state.daily.saved = state.daily.saved === true;
    state.daily.claimed = state.daily.claimed === true;
    state.weekly.draws = Number.isFinite(state.weekly.draws) ? Math.max(0, state.weekly.draws) : 0;
    state.weekly.claimed = state.weekly.claimed === true;

    if (!state.special || typeof state.special !== "object") {
        state.special = { claimed: false };
    }

    state.special.claimed = state.special.claimed === true;
    return state;
}

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function createDefaultData() {
    return { version: STORAGE_VERSION, saved: [], stamps: [], plans: [], profile: null };
}

function normalizeData(value) {
    if (!isRecord(value)) return null;

    const savedSource = Array.isArray(value.saved)
        ? value.saved
        : Array.isArray(value.savedDestinations)
          ? value.savedDestinations
          : [];

    const saved = [...new Set(savedSource.filter((name) =>
        typeof name === "string" && Object.prototype.hasOwnProperty.call(destinations, name),
    ))];

    const stampsSource = Array.isArray(value.stamps)
        ? value.stamps
        : Array.isArray(value.cultureStamps)
          ? value.cultureStamps
          : [];

    const stamps = stampsSource.filter((stamp) => typeof stamp === "string");

    const plansSource = Array.isArray(value.plans)
        ? value.plans
        : Array.isArray(value.savedPlans)
          ? value.savedPlans
          : [];

    const usedPlanIds = new Set();
    let nextPlanId = Date.now();

    const plans = plansSource.filter(isRecord).map((plan) => {
        const candidateId = Number(plan.id);
        let id = Number.isSafeInteger(candidateId) && !usedPlanIds.has(candidateId)
            ? candidateId
            : nextPlanId++;

        while (usedPlanIds.has(id)) id = nextPlanId++;
        usedPlanIds.add(id);

        return {
            id,
            type: typeof plan.type === "string" && plan.type.trim() ? plan.type.trim() : "trip",
            title: typeof plan.title === "string" && plan.title.trim() ? plan.title : "My saved plan",
            values: isRecord(plan.values) ? plan.values : {},
        };
    });

    const profileSource = isRecord(value.profile)
        ? value.profile
        : isRecord(value.user)
          ? value.user
          : null;

    let profile = null;

    if (profileSource) {
        const name = [profileSource.name, profileSource.displayName, profileSource.fullName].find(
            (item) => typeof item === "string" && item.trim(),
        );

        const email = [profileSource.email, profileSource.emailAddress].find(
            (item) => typeof item === "string",
        );

        if (name || email) {
            const avatar = typeof profileSource.avatar === "string" ? profileSource.avatar : "🌸";

            const avatarColor =
                typeof profileSource.avatarColor === "string" &&
                /^#[0-9a-f]{6}$/i.test(profileSource.avatarColor)
                    ? profileSource.avatarColor
                    : "#496ac2";

            profile = {
                name: name ? name.trim() : "Travel Dreamer",
                email: email || "",
                avatar,
                avatarColor,
            };
        }
    }

    return {
        version: STORAGE_VERSION,
        saved,
        stamps,
        plans,
        profile,
        avatar: typeof value.avatar === "string" ? value.avatar : undefined,
        avatarColor:
            typeof value.avatarColor === "string" && /^#[0-9a-f]{6}$/i.test(value.avatarColor)
                ? value.avatarColor
                : undefined,
        questState: isRecord(value.questState) ? value.questState : undefined,
    };
}

function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return createDefaultData();

    let parsed;

    try {
        parsed = JSON.parse(stored);
    } catch {
        localStorage.removeItem(STORAGE_KEY);
        dataLoadNotice = "An outdated saved-data format was cleared. You can start fresh.";
        return createDefaultData();
    }

    const normalized = normalizeData(parsed);

    if (!normalized) {
        localStorage.removeItem(STORAGE_KEY);
        dataLoadNotice = "An outdated saved-data format was cleared. You can start fresh.";
        return createDefaultData();
    }

    if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        dataLoadNotice = "Your saved travel data was updated for this version.";
    }

    return normalized;
}

function saveData() {
    data.version = STORAGE_VERSION;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    renderProfile();
    renderQuestBoard();
}

function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 2400);
}

function renderDestination(name) {
    const d = destinations[name];
    if (!d) return;

    selectedDestination = name;
    $("#destinationImage").src = d.image;
    $("#destinationImage").alt = name + " destination illustration";
    $("#destinationName").textContent = name.toUpperCase();
    $("#destinationDescription").textContent = d.desc;
    $("#destinationFacts").innerHTML = d.facts.map((x) => `<span>${x}</span>`).join("");

    $$(".map-pin").forEach((b) =>
        b.classList.toggle("selected", b.dataset.destination === name)
    );

    $("#saveDestination").textContent = data.saved.includes(name)
        ? "♥ Saved destination"
        : "♡ Save destination";
}

function renderDestinationCards() {
    $("#destinationGrid").innerHTML = Object.entries(destinations)
        .map(([name, d]) =>
            `<button class="mini-destination" data-card-destination="${name}"><span>${d.emoji}</span>${name}</button>`
        )
        .join("");

    $$("[data-card-destination]").forEach((b) =>
        b.addEventListener("click", () => renderDestination(b.dataset.cardDestination))
    );
}

$$(".map-pin").forEach((b) =>
    b.addEventListener("click", () => renderDestination(b.dataset.destination))
);

$("#destinationLearn").addEventListener("click", () =>
    openDetail(selectedDestination, destinations[selectedDestination].long)
);

$("#saveDestination").addEventListener("click", () => {
    const n = selectedDestination;

    if (data.saved.includes(n)) {
        data.saved = data.saved.filter((x) => x !== n);
        toast(n + " removed from saved places");
    } else {
        data.saved.push(n);
        getQuestState().daily.saved = true;
        toast(n + " saved to your profile");
    }

    saveData();
    renderDestination(n);
});

renderDestinationCards();
renderDestination("Tokyo");

const plannerTypes = {
    visa: {
        title: "VISA APPLICATIONS",
        form: "Start your application checklist",
        text: "Use this checklist to organise details you may need before travelling. Visa rules depend on your nationality and can change, so confirm requirements with the official Japanese embassy or immigration website.",
        bullets: [
            "Check entry requirements for your passport.",
            "Prepare the documents requested by the embassy.",
            "Allow enough time for processing.",
        ],
        fields: [
            ["Full name", "text", "Your full name"],
            ["Nationality", "text", "Your nationality"],
            ["Date of birth", "date", ""],
            ["Arrival date", "date", ""],
            ["Departure date", "date", ""],
            ["Document checklist", "text", "e.g. passport, photo"],
        ],
    },
    flight: {
        title: "FLIGHT TICKETS",
        form: "Flight planning details",
        text: "Record the flight information you are comparing. This form does not search live fares or issue tickets.",
        bullets: [
            "Compare flight times and baggage rules.",
            "Check airport transfer options.",
            "Review your airline’s change and cancellation policy.",
        ],
        fields: [
            ["From (departure)", "text", "City or airport"],
            ["To (destination)", "text", "Japan / city"],
            ["Departure date", "date", ""],
            ["Passenger name", "text", "Full name"],
            ["Airline", "text", "Airline name"],
            ["Flight number", "text", "Optional"],
        ],
    },
    hotel: {
        title: "HOTEL BOOKING",
        form: "Accommodation planning",
        text: "Keep accommodation ideas and dates in one place. No hotel room is reserved by saving this form.",
        bullets: [
            "Check location and transport connections.",
            "Review check-in and check-out times.",
            "Read the cancellation policy before booking.",
        ],
        fields: [
            ["Hotel name", "text", "Hotel or property"],
            ["Check-in date", "date", ""],
            ["Check-out date", "date", ""],
            ["Number of guests", "number", "1"],
            ["Room type", "text", "e.g. twin, double"],
            ["Guest name", "text", "Full name"],
        ],
    },
};

let currentPlanner = "visa";

function renderPlanner(type) {
    currentPlanner = type;
    const p = plannerTypes[type];

    $("#plannerInfoTitle").textContent = p.title;
    $("#formTitle").textContent = p.form;
    $("#plannerInfoText").textContent = p.text;
    $("#plannerBullets").innerHTML = p.bullets.map((x) => `<li>${x}</li>`).join("");

    $("#formFields").innerHTML = p.fields
        .map(([label, kind, placeholder], i) =>
            `<label class="field">${label}<input name="field${i}" type="${kind}" placeholder="${placeholder || ""}" ${i === 0 ? "required" : ""}></label>`
        )
        .join("");

    $$(".planner-tab").forEach((b) =>
        b.classList.toggle("active", b.dataset.tab === type)
    );

    $("#plannerFeedback").textContent = "";
}

$$(".planner-tab").forEach((b) =>
    b.addEventListener("click", () => renderPlanner(b.dataset.tab))
);

$("#plannerForm").addEventListener("submit", (e) => {
    e.preventDefault();

    const values = Object.fromEntries(new FormData(e.currentTarget).entries());
    const first = Object.values(values).find(Boolean) || "My plan";

    data.plans.unshift({ id: Date.now(), type: currentPlanner, title: first, values });

    saveData();
    renderPlans();
    e.currentTarget.reset();

    $("#plannerFeedback").textContent = "Saved in this browser!";
    toast("Your " + currentPlanner + " details have been saved.");
});

function renderPlans() {
    const box = $("#savedPlans");

    if (!data.plans.length) {
        box.innerHTML = '<p class="muted">Your saved planning details will appear here.</p>';
        return;
    }

    box.innerHTML = data.plans
        .map((p) =>
            `<div class="saved-plan"><span><b>${escapeHTML(p.type.toUpperCase())}</b> · ${escapeHTML(p.title)}</span><button data-delete-plan="${p.id}">REMOVE</button></div>`
        )
        .join("");

    $$("[data-delete-plan]").forEach((b) =>
        b.addEventListener("click", () => {
            data.plans = data.plans.filter((p) => p.id !== Number(b.dataset.deletePlan));
            saveData();
            renderPlans();
        })
    );
}

renderPlanner("visa");
renderPlans();

$("#tipsExpand").addEventListener("click", () => {
    const box = $("#tipsExtra");
    box.hidden = !box.hidden;
    $("#tipsExpand").textContent = box.hidden ? "READ MORE" : "SHOW LESS";
});

const detailTopics = {
    tanabata:
        "Tanabata is celebrated on different dates in different parts of Japan. Colourful decorations and tanzaku wish strips are a familiar part of the celebration. Some cities hold large festivals with streamers, food stalls and parades.",
    kimono:
        "Kimono are worn for ceremonies and special occasions, while yukata are lighter and often worn at summer festivals. Patterns, fabrics and styling can reflect the season and the formality of an event.",
};

$$(".read-more").forEach((b) =>
    b.addEventListener("click", () =>
        openDetail(
            b.dataset.topic === "tanabata" ? "Tanabata Festival" : "Kimonos",
            detailTopics[b.dataset.topic]
        )
    )
);


// ==========================================
// LUCKY DRAW + GACHAPON SURPRISE
// ==========================================

const prizes = [
    {
        title: "A festival wish",
        text: "Write a wish on a tanzaku paper strip during Tanabata celebrations.",
        stamp: "🎋",
    },
    {
        title: "A tiny etiquette tip",
        text: "At many shrines, pause and follow the posted guidance before entering sacred areas.",
        stamp: "⛩️",
    },
    {
        title: "A food adventure",
        text: "Try a regional speciality on your journey — Japan’s local food culture changes from place to place.",
        stamp: "🍡",
    },
    {
        title: "A seasonal surprise",
        text: "Look up what flowers, leaves or festivals are in season during your travel dates.",
        stamp: "🌸",
    },
    {
        title: "A travel perk",
        text: "You earned a little lucky traveller stamp for your collection!",
        stamp: "🎟️",
    },
];


// ==========================================
// MAGICAL PRIZE SOUND EFFECT
// ==========================================

let gachaAudioContext = null;

function prepareGachaSound() {
    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
            console.warn("Audio is not supported by this browser.");
            return;
        }

        if (!gachaAudioContext) {
            gachaAudioContext = new AudioContextClass();
        }

        // Activate audio from the user's click
        if (gachaAudioContext.state === "suspended") {
            gachaAudioContext.resume().catch(console.error);
        }

    } catch (error) {
        console.error("Audio error:", error);
    }
}

function playPrizeSound() {
    if (!gachaAudioContext) return;

    const ctx = gachaAudioContext;

    function playChime() {

        if (ctx.state !== "running") return;

        // Magical rising celebration notes
        const notes = [523.25, 659.25, 783.99, 1046.50];

        notes.forEach((frequency, index) => {

            const oscillator = ctx.createOscillator();
            const gain = ctx.createGain();

            oscillator.type = "sine";
            oscillator.frequency.value = frequency;

            const start = ctx.currentTime + index * 0.16;

            gain.gain.setValueAtTime(0.0001, start);

            gain.gain.linearRampToValueAtTime(
                0.3,
                start + 0.04
            );

            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                start + 0.45
            );

            oscillator.connect(gain);
            gain.connect(ctx.destination);

            oscillator.start(start);
            oscillator.stop(start + 0.5);

        });
    }

    // Make sure browser audio is activated
    if (ctx.state === "suspended") {
        ctx.resume()
            .then(playChime)
            .catch(console.error);
    } else {
        playChime();
    }
}


// ==========================================
// CONFETTI CELEBRATION
// ==========================================

function launchConfetti() {
    const colors = [
        "#ff9fc9",
        "#ffd6e7",
        "#b9e9f5",
        "#fff0a8",
        "#c9b8ff",
        "#ffffff",
        "#ffb6a3"
    ];

    const container = document.createElement("div");
    container.id = "gachaConfetti";

    document.body.appendChild(container);

    for (let i = 0; i < 100; i++) {
        const piece = document.createElement("span");

        piece.className = "confetti-piece";

        piece.style.left = Math.random() * 100 + "vw";
        piece.style.backgroundColor =
            colors[Math.floor(Math.random() * colors.length)];

        piece.style.animationDelay = Math.random() * 1.2 + "s";
        piece.style.animationDuration = (2.5 + Math.random() * 2) + "s";

        piece.style.setProperty(
            "--drift",
            (Math.random() * 300 - 150) + "px"
        );

        piece.style.width = (6 + Math.random() * 8) + "px";
        piece.style.height = (8 + Math.random() * 12) + "px";

        container.appendChild(piece);
    }

    setTimeout(() => {
        container.remove();
    }, 6000);
}

// ==========================================
// DRAW PRIZE
// ==========================================

function drawPrize(showPopup = false) {
    if (!requireLogin()) return null;

    const p = prizes[Math.floor(Math.random() * prizes.length)];

    $("#drawResult").innerHTML =
        `<div><div style="font-size:32px">${p.stamp}</div><b>${p.title}</b><p>${p.text}</p></div>`;

    data.stamps.push(p.stamp);
    getQuestState().weekly.draws += 1;

    saveData();

    toast("A new culture stamp was added!");

    if (showPopup) {
        showSurprisePopup(p);
    }

    return p;
}

// ==========================================
// FULL SCREEN SURPRISE POPUP
// ==========================================

function showSurprisePopup(prize) {
    let popup = $("#surprisePopup");

    if (!popup) {
        popup = document.createElement("div");
        popup.id = "surprisePopup";

        popup.innerHTML = `
            <div class="surprise-content">

                <button class="surprise-close" aria-label="Close">×</button>

                <div class="surprise-decoration">
                    ✿ ✨ 🌸 ✨ ✿
                </div>

                <div class="surprise-stamp" id="surpriseStamp"></div>

                <h2>YOU GOT A SURPRISE!</h2>

                <h3 id="surpriseTitle"></h3>

                <p id="surpriseText"></p>

                <div class="surprise-decoration">
                    ♡ A LITTLE GIFT FROM JAPAN ♡
                </div>

                <button class="surprise-ok">YAY! THANK YOU</button>

            </div>
        `;

        document.body.appendChild(popup);

        popup.querySelector(".surprise-close").addEventListener(
            "click", closeSurprisePopup
        );

        popup.querySelector(".surprise-ok").addEventListener(
            "click", closeSurprisePopup
        );

        popup.addEventListener("click", (e) => {
            if (e.target === popup) closeSurprisePopup();
        });
    }

    $("#surpriseStamp").textContent = prize.stamp;
    $("#surpriseTitle").textContent = prize.title;
    $("#surpriseText").textContent = prize.text;

    popup.classList.add("show");

    document.body.style.overflow = "hidden";

    // Celebration!
    playPrizeSound();
    launchConfetti();
}

// ==========================================
// CLOSE POPUP
// ==========================================

function closeSurprisePopup() {
    const popup = $("#surprisePopup");

    if (popup) popup.classList.remove("show");

    document.body.style.overflow = "";
}

// ==========================================
// SURPRISE STYLING
// ==========================================

if (!$("#surpriseStyles")) {
    const style = document.createElement("style");
    style.id = "surpriseStyles";

    style.textContent = `

        #surprisePopup {
            position: fixed;
            inset: 0;
            z-index: 99999;
            background: rgba(30, 35, 65, 0.78);
            backdrop-filter: blur(12px);
            display: none;
            align-items: center;
            justify-content: center;
            padding: 20px;
            box-sizing: border-box;
        }

        #surprisePopup.show {
            display: flex;
            animation: surpriseFade 0.4s ease;
        }

        .surprise-content {
            position: relative;
            background: linear-gradient(145deg, #fff8fc, #eaf5ff);
            border: 4px solid white;
            border-radius: 30px;
            padding: 45px 30px;
            width: min(440px, 100%);
            text-align: center;
            box-shadow: 0 15px 60px rgba(0,0,0,.2);

            animation:
                surprisePop 0.5s ease,
                surprisePulse 1.5s ease-in-out 0.5s infinite;
        }

        .surprise-close {
            position: absolute;
            top: 12px;
            right: 18px;
            border: none;
            background: none;
            font-size: 32px;
            color: #e78db5;
            cursor: pointer;
        }

        .surprise-decoration {
            color: #e78db5;
            font-size: 17px;
            margin: 12px 0;
        }

        .surprise-stamp {
            font-size: 75px;
            margin: 20px 0;
            animation: stampBounce 1.2s ease-in-out infinite;
        }

        .surprise-content h2 {
            color: #e78db5;
            font-size: 25px;
            margin: 10px 0;
        }

        .surprise-content h3 {
            color: #526ca7;
            font-size: 21px;
        }

        .surprise-content p {
            color: #65718e;
            line-height: 1.7;
        }

        .surprise-ok {
            background: #ee91b8;
            color: white;
            border: none;
            border-radius: 30px;
            padding: 14px 28px;
            margin-top: 20px;
            font-weight: 800;
            cursor: pointer;
            transition: 0.3s;
        }

        .surprise-ok:hover {
            transform: translateY(-3px) scale(1.05);
            filter: brightness(1.08);
        }

        /* CONFETTI */

        #gachaConfetti {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            pointer-events: none;
            z-index: 100001;
        }

        .confetti-piece {
            position: absolute;
            top: -25px;
            border-radius: 3px;
            opacity: 0;
            animation: confettiFall linear forwards;
        }

        @keyframes confettiFall {
            0% {
                transform: translate3d(0, -20px, 0) rotate(0deg);
                opacity: 1;
            }

            80% {
                opacity: 1;
            }

            100% {
                transform:
                    translate3d(var(--drift), 110vh, 0)
                    rotate(900deg);
                opacity: 0;
            }
        }

        /* POPUP ANIMATIONS */

        @keyframes surpriseFade {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        @keyframes surprisePop {
            from {
                transform: scale(.7);
                opacity: 0;
            }

            to {
                transform: scale(1);
                opacity: 1;
            }
        }

        @keyframes surprisePulse {
            0%, 100% {
                transform: scale(1);
            }

            50% {
                transform: scale(1.035);
            }
        }

        @keyframes stampBounce {
            0%, 100% {
                transform: translateY(0) rotate(-4deg);
            }

            50% {
                transform: translateY(-10px) rotate(4deg);
            }
        }

    `;

    document.head.appendChild(style);
}

// ==========================================
// DRAW BUTTON
// ==========================================

$("#drawButton").addEventListener("click", () => drawPrize());

// ==========================================
// GACHAPON MACHINE
// ==========================================

const GACHA_GIF_PATH = "imgs/gatchafinal.gif";
const GACHA_GIF_DURATION = 3000;

let gachaPlaying = false;

$("#gachapon").addEventListener("click", () => {

    if (!requireLogin()) return;
    if (gachaPlaying) return;

    const button = $("#gachapon");
    const img = $("#gachapon img");

    const originalImage =
        img.dataset.originalImage || img.getAttribute("src");

    img.dataset.originalImage = originalImage;

    // Prepare sound during the click interaction
    prepareGachaSound();

    gachaPlaying = true;
    button.disabled = true;

    // Play GIF once
    img.src = GACHA_GIF_PATH + "?play=" + Date.now();

    // Wait for GIF to finish
    setTimeout(() => {

        img.src = originalImage;

        // Prize popup, sound and confetti
        drawPrize(true);

        gachaPlaying = false;
        button.disabled = false;

    }, GACHA_GIF_DURATION);

});

// ==========================================
// PROFILE
// ==========================================

function renderProfile() {
    const p = data.profile;
    const avatar = (p && p.avatar) || data.avatar || "🌸";
    const avatarColor = (p && p.avatarColor) || data.avatarColor || "";

    $("#profileAvatar").textContent = avatar;
    $("#profileAvatar").style.backgroundColor = avatarColor;
    $(".avatar-mini").textContent = avatar;
    $(".avatar-mini").style.backgroundColor = avatarColor;

    $("#profileName").textContent = p ? p.name : "Travel Dreamer";
    $("#profileFullName").textContent = p ? p.name : "Travel Dreamer";
    $("#profileEmail").textContent = p ? p.email : "Sign in to personalise your profile";

    $("#signOut").hidden = !p;
    $("#savedDestinationNames").textContent = data.saved.join(", ") || "None yet";
    $("#stampCount").textContent = data.stamps.length;
    $("#profileExpCount").textContent = getQuestState().exp;

    $("#stampShelf").innerHTML = data.stamps.length
        ? data.stamps.map((s) =>
            `<span class="stamp" title="Culture stamp">${escapeHTML(s)}</span>`
          ).join("")
        : '<span class="empty-stamp">Your stamps will appear here ✿</span>';

    $("#loginOpen").textContent = p ? "PROFILE" : "LOGIN";
}

function renderQuestBoard() {
    const state = getQuestState();

    const quests = [
        { id: "daily", progress: state.daily.saved ? 1 : 0, target: 1, claimed: state.daily.claimed },
        { id: "weekly", progress: Math.min(state.weekly.draws, 3), target: 3, claimed: state.weekly.claimed },
        { id: "special", progress: data.plans.length > 0 ? 1 : 0, target: 1, claimed: state.special.claimed },
    ];

    $("#questExp").textContent = state.exp;

    quests.forEach((quest) => {
        const progressPercent = (quest.progress / quest.target) * 100;
        const progress = $(`#${quest.id}QuestProgress`);
        const bar = $(`#${quest.id}QuestBar`);
        const button = $(`[data-claim-quest="${quest.id}"]`);

        progress.textContent = `${quest.progress} / ${quest.target}`;
        bar.style.width = `${progressPercent}%`;
        bar.parentElement.setAttribute("aria-valuenow", quest.progress);

        button.disabled = quest.progress < quest.target || quest.claimed;

        button.textContent = quest.claimed
            ? "KEEPSAKE CLAIMED"
            : quest.progress >= quest.target
              ? `CLAIM ${QUEST_REWARDS[quest.id].exp} EXP`
              : "QUEST IN PROGRESS";
    });

    const knownCollectibles = Object.values(QUEST_REWARDS);

    const collectibleIcons = state.collectibles
        .map((icon) => knownCollectibles.find((reward) => reward.collectible === icon))
        .filter(Boolean)
        .map((reward) =>
            `<span class="quest-keepsake" title="${reward.name}">${reward.collectible}</span>`
        )
        .join("");

    $("#questCollectibles").innerHTML =
        collectibleIcons || '<span class="quest-empty">Your keepsakes will appear here ✿</span>';
}

function claimQuest(id) {
    if (!requireLogin()) return;

    const state = getQuestState();
    const reward = QUEST_REWARDS[id];

    if (!reward) return;

    let quest;

    if (id === "daily") {
        quest = { complete: state.daily.saved, claimed: state.daily.claimed };
    } else if (id === "weekly") {
        quest = { complete: state.weekly.draws >= 3, claimed: state.weekly.claimed };
    } else {
        quest = { complete: data.plans.length > 0, claimed: state.special.claimed };
    }

    if (!quest.complete || quest.claimed) return;

    state[id].claimed = true;
    state.exp += reward.exp;
    state.collectibles.push(reward.collectible);

    saveData();
    toast(`Quest complete! +${reward.exp} EXP and a ${reward.name}.`);
}

$$("[data-claim-quest]").forEach((button) =>
    button.addEventListener("click", () => claimQuest(button.dataset.claimQuest))
);

renderProfile();
renderQuestBoard();

let avatarDraft = { avatar: "🌸", color: "#496ac2" };

function renderAvatarOptions() {
    $("#avatarPreviewIcon").textContent = avatarDraft.avatar;
    $("#avatarPreview").style.backgroundColor = avatarDraft.color;
    $("#avatarPreview").setAttribute("aria-label", "Avatar preview: " + avatarDraft.avatar);

    $$(".avatar-choice").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.avatar === avatarDraft.avatar));
    });

    $$(".avatar-colour-choice").forEach((button) => {
        button.style.backgroundColor = button.dataset.avatarColor;
        button.setAttribute("aria-pressed", String(button.dataset.avatarColor === avatarDraft.color));
    });
}

function openAvatarEditor() {
    if (!requireLogin()) return;

    const p = data.profile;

    avatarDraft = {
        avatar: (p && p.avatar) || data.avatar || "🌸",
        color: (p && p.avatarColor) || data.avatarColor || "#496ac2",
    };

    renderAvatarOptions();

    $("#profile").hidden = true;
    $("#avatarEditor").hidden = false;
    $("#avatarEditor").scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeAvatarEditor() {
    $("#avatarEditor").hidden = true;
    $("#profile").hidden = false;
    $("#profile").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openModal(id) {
    $("#" + id).hidden = false;
    document.body.style.overflow = "hidden";
}

function closeModal(id) {
    $("#" + id).hidden = true;
    document.body.style.overflow = "";
}

function requireLogin() {
    if (data.profile) return true;
    openModal("loginModal");
    return false;
}

$$("[data-close]").forEach((b) =>
    b.addEventListener("click", () => closeModal(b.dataset.close))
);

$$(".modal-backdrop").forEach((m) =>
    m.addEventListener("click", (e) => {
        if (e.target === m) closeModal(m.id);
    })
);

$("#loginOpen").addEventListener("click", () => openModal("loginModal"));

$("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();

    const f = new FormData(e.currentTarget);

    data.profile = {
        name: f.get("name"),
        email: f.get("email"),
        avatar: data.avatar || "🌸",
        avatarColor: data.avatarColor || "#496ac2",
    };

    saveData();

    $("#loginFeedback").textContent = "Your local demo profile is ready!";
    $("#loginOpen").textContent = "PROFILE";

    toast("Welcome, " + data.profile.name + "!");

    setTimeout(() => closeModal("loginModal"), 900);
});

$("#signOut").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);

    data = createDefaultData();

    $("#profile").hidden = false;
    $("#avatarEditor").hidden = true;
    $("#drawResult").textContent = "Your surprise is waiting…";

    renderDestination(selectedDestination);
    renderPlans();
    renderProfile();
    renderQuestBoard();

    toast("Signed out. Your saved travel data has been cleared.");
});

$("#changeAvatar").addEventListener("click", openAvatarEditor);
$("#returnProfile").addEventListener("click", closeAvatarEditor);

$("#useAvatar").addEventListener("click", () => {
    if (!requireLogin()) return;

    data.profile.avatar = avatarDraft.avatar;
    data.profile.avatarColor = avatarDraft.color;

    saveData();
    closeAvatarEditor();

    toast("Profile avatar updated");
});

$$(".avatar-choice").forEach((button) => {
    button.addEventListener("click", () => {
        avatarDraft.avatar = button.dataset.avatar;
        renderAvatarOptions();
    });
});

$$(".avatar-colour-choice").forEach((button) => {
    button.addEventListener("click", () => {
        avatarDraft.color = button.dataset.avatarColor;
        renderAvatarOptions();
    });
});

$("#editProfile").addEventListener("click", () => {
    if (!requireLogin()) return;

    const next = prompt("Choose a display name:", data.profile.name);

    if (next && next.trim()) {
        data.profile.name = next.trim();
        saveData();
        toast("Profile updated");
    }
});

$("#returnTop").addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "smooth" })
);

function openDetail(title, body) {
    $("#detailTitle").textContent = title;
    $("#detailBody").innerHTML = `<p>${escapeHTML(body)}</p>`;
    openModal("detailModal");
}

function escapeHTML(s) {
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        })[c],
    );
}

// ==========================================
// SEARCH
// ==========================================

const searchable = [
    ...Object.entries(destinations).map(([name, d]) => ({
        title: name,
        desc: d.desc,
        section: "destinations",
        body: d.long,
    })),
    {
        title: "Japan Food Guide",
        desc: "Ramen, tempura, sushi, regional specialities and street snacks.",
        section: "culture",
        body: "Explore local dishes and regional food traditions across Japan.",
    },
    {
        title: "Gourmet Guide",
        desc: "Seasonal kaiseki courses, fresh market catches and local favourites.",
        section: "culture",
        body: "Look for seasonal menus and regional ingredients.",
    },
    {
        title: "Tanabata Festival",
        desc: "The Star Festival, tanzaku wishes and colourful bamboo decorations.",
        section: "culture",
        body: detailTopics.tanabata,
    },
    {
        title: "Kimonos",
        desc: "Traditional clothing, yukata and Japanese textile craft.",
        section: "culture",
        body: detailTopics.kimono,
    },
    {
        title: "Travel tips",
        desc: "IC cards, cash, transport, rubbish and shrine etiquette.",
        section: "tips",
        body: "Plan your routes, carry a little cash and check local etiquette.",
    },
    {
        title: "Visa application",
        desc: "Organise your travel document checklist.",
        section: "planner",
        body: plannerTypes.visa.text,
    },
];

function runSearch() {
    const q = $("#siteSearch").value.trim().toLowerCase();
    const out = $("#searchResults");

    if (!q) {
        out.innerHTML = '<p class="muted">Search destinations, food, culture and travel tips.</p>';
        return;
    }

    const found = searchable.filter((x) =>
        (x.title + " " + x.desc).toLowerCase().includes(q)
    );

    out.innerHTML = found.length
        ? found.map((x, i) =>
            `<article class="search-result"><b>${escapeHTML(x.title)}</b><p>${escapeHTML(x.desc)}</p><button data-result="${i}">OPEN →</button></article>`
          ).join("")
        : '<p class="muted">No matches yet. Try “Tokyo”, “food”, “kimono” or “travel tips”.</p>';

    $$("[data-result]", out).forEach((b, i) =>
        b.addEventListener("click", () => {
            const x = found[i];

            if (destinations[x.title]) {
                renderDestination(x.title);
            } else {
                openDetail(x.title, x.body);
            }

            location.hash = "#" + x.section;
        })
    );
}

$("#siteSearch").addEventListener("input", runSearch);

$("#clearSearch").addEventListener("click", () => {
    $("#siteSearch").value = "";
    runSearch();
});

$("#searchOpen").addEventListener("click", () => {
    location.hash = "#search";
    setTimeout(() => $("#siteSearch").focus(), 350);
});

// ==========================================
// NAVIGATION
// ==========================================

$("#menuToggle").addEventListener("click", () => {
    const n = $("#mainNav");

    n.classList.toggle("open");

    $("#menuToggle").setAttribute(
        "aria-expanded",
        n.classList.contains("open")
    );
});

$$(".nav-link").forEach((a) =>
    a.addEventListener("click", () => {
        $("#mainNav").classList.remove("open");
        $("#menuToggle").setAttribute("aria-expanded", "false");
    })
);

const sections = $$("main section[id]");

const observer = new IntersectionObserver(
    (entries) =>
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                $$(".nav-link").forEach((a) =>
                    a.classList.toggle(
                        "active",
                        a.getAttribute("href") === "#" + entry.target.id
                    )
                );
            }
        }),
    { rootMargin: "-35% 0px -55% 0px" },
);

sections.forEach((s) => observer.observe(s));

if (dataLoadNotice) {
    setTimeout(() => toast(dataLoadNotice), 300);
}
