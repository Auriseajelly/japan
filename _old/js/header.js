const headerMount = document.getElementById("site-header");

if (!headerMount) {
    throw new Error('Missing element with id "site-header"');
}

const projectRoot = new URL("../", document.currentScript.src);
const asset = (filename) => new URL("imgs/" + filename, projectRoot).href;
const page = (filename) => new URL(filename, projectRoot).href;

headerMount.innerHTML = `
    <nav>
        <div class="nav-bg">
            <img src="${asset("nav.png")}" alt="Background" />
        </div>
        <div class="container">
            <a class="logo" href="${page("index.html")}">
                <img src="${asset("logo.png")}" alt="logo" />
            </a>
            <ul class="nav-items">
                <li class="nav-item">
                    <a href="${page("index.html")}" class="item-link" data-page="index.html">
                        <div class="link-icon"><img src="${asset("house-svgrepo-com.svg")}" alt="" /></div>
                        <div class="link-text">HOME</div>
                    </a>
                </li>
                <li class="nav-item">
                    <a href="${page("pages/destinations.html")}" class="item-link" data-page="pages/destinations.html">
                        <div class="link-icon"><img src="${asset("location-pin-svgrepo-com.svg")}" alt="" /></div>
                        <div class="link-text">DESTINATIONS</div>
                    </a>
                </li>
                <li class="nav-item">
                    <a href="#" class="item-link">
                        <div class="link-icon"><img src="${asset("book-svgrepo-com.svg")}" alt="" /></div>
                        <div class="link-text">TRIP PLANNER</div>
                    </a>
                </li>
                <li class="nav-item">
                    <a href="${page("pages/travel-tips.html")}" class="item-link" data-page="pages/travel-tips.html">
                        <div class="link-icon"><img src="${asset("info-svgrepo-com.svg")}" alt="" /></div>
                        <div class="link-text">TRAVEL TIPS</div>
                    </a>
                </li>
                <li class="nav-item">
                    <a href="${page("pages/culture-events.html")}" class="item-link" data-page="pages/culture-events.html" data-pages="pages/tanabata.html,pages/kimonos.html">
                        <div class="link-icon"><img src="${asset("plant-svgrepo-com.svg")}" alt="" /></div>
                        <div class="link-text">CULTURE/EVENTS</div>
                    </a>
                </li>
            </ul>
            <div class="other">
                <div class="nav-links">
                    <a href="${page("pages/search.html")}" class="nav-link">
                        <img src="${asset("search-svgrepo-com.svg")}" alt="">
                    </a>
                    <a href="${page("pages/profile.html")}" class="nav-link profile">
                        <img src="${asset("sakura.png")}" alt="">
                    </a>
                    <a href="${page("pages/login.html")}" class="nav-link login">LOGIN</a>
                </div>
            </div>
        </div>
    </nav>
`;

const currentPath = window.location.pathname.endsWith("/")
    ? window.location.pathname + "index.html"
    : window.location.pathname;

headerMount.querySelectorAll(".item-link[data-page]").forEach((link) => {
    const linkedPages = [link.dataset.page, ...(link.dataset.pages || "").split(",")]
        .filter(Boolean)
        .map((filename) => new URL(filename, projectRoot).pathname);

    if (linkedPages.includes(currentPath)) {
        link.setAttribute("aria-current", "page");
    }
});
