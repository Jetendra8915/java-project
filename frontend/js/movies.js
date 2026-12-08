import {
    apiRequest,
    escapeHTML,
    FALLBACK_POSTER,
    initNavbarAuth,
    resolvePosterUrl,
    showToast
} from "./api.js";

function navigateToMovieDetails(movie) {
    localStorage.setItem("selectedMovieId", String(movie.id));
    localStorage.setItem("selectedMovie", movie.title);
    window.location.href = `movie-details.html?movieId=${encodeURIComponent(movie.id)}`;
}

function createMovieCard(movie, showLanguageBottom = false) {
    const card = document.createElement("article");
    card.className = "movie-card";

    const posterSrc = resolvePosterUrl(movie.posterUrl);
    const badgeHTML = movie.formatBadge
        ? `<span class="movie-status">${escapeHTML(movie.formatBadge)}</span>`
        : "";
    const bottomLeft = showLanguageBottom
        ? `<span class="language">${escapeHTML(movie.language)}</span>`
        : `<span>${escapeHTML(movie.formatBadge || movie.language)}</span>`;

    card.innerHTML = `
        <div class="movie-poster">
            <img src="${escapeHTML(posterSrc)}" alt="${escapeHTML(movie.title)} poster">
            <span class="rating">⭐ ${Number(movie.rating || 0).toFixed(1)}</span>
            ${badgeHTML}
        </div>
        <div class="movie-details">
            <h3>${escapeHTML(movie.title)}</h3>
            <p class="movie-meta">
                ${escapeHTML(movie.genre)}<br>
                ${escapeHTML(movie.duration)}
            </p>
            <div class="movie-bottom">
                ${bottomLeft}
                <button type="button" class="book-btn">Book Now</button>
            </div>
        </div>
    `;

    const img = card.querySelector("img");
    img.addEventListener("error", () => {
        img.src = FALLBACK_POSTER;
    });

    card.querySelector(".book-btn").addEventListener("click", () => {
        navigateToMovieDetails(movie);
    });

    return card;
}

async function initHomePage() {
    initNavbarAuth();

    const grid = document.getElementById("movieGrid");
    const noMovies = document.getElementById("noMovies");
    const searchInput = document.getElementById("movieSearch");
    const searchBtn = document.getElementById("searchBtn");
    const genreButtons = document.querySelectorAll(".genre");

    let allMovies = [];
    let activeGenre = "All";

    function renderHomeMovies() {
        const searchTerm = (searchInput?.value || "").trim().toLowerCase();
        const filtered = allMovies.filter((m) => {
            const matchesGenre =
                activeGenre === "All" ||
                String(m.genre || "").toLowerCase().includes(activeGenre.toLowerCase());
            const matchesSearch =
                !searchTerm ||
                String(m.title || "").toLowerCase().includes(searchTerm) ||
                String(m.genre || "").toLowerCase().includes(searchTerm);
            return matchesGenre && matchesSearch;
        });

        grid.innerHTML = "";
        if (filtered.length === 0) {
            if (noMovies) noMovies.style.display = "block";
            return;
        }
        if (noMovies) noMovies.style.display = "none";

        filtered.forEach((movie) => {
            grid.appendChild(createMovieCard(movie, false));
        });
    }

    genreButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            genreButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            activeGenre = btn.dataset.genre || "All";
            renderHomeMovies();
        });
    });

    if (searchInput) {
        searchInput.addEventListener("input", renderHomeMovies);
    }
    if (searchBtn) {
        searchBtn.addEventListener("click", renderHomeMovies);
    }

    try {
        let movies = await apiRequest("/movies?trending=true");
        if (!Array.isArray(movies) || movies.length === 0) {
            movies = await apiRequest("/movies");
        }
        allMovies = Array.isArray(movies) ? movies : [];
        renderHomeMovies();
    } catch (err) {
        grid.innerHTML = `<p class="loading-state">Unable to load trending movies. Please ensure the backend server is running.</p>`;
        showToast(err.message || "Failed to load movies.", "error");
    }
}

async function initMoviesPage() {
    initNavbarAuth();

    const grid = document.getElementById("movieGrid");
    const countEl = document.getElementById("movieCount");
    const noResultsEl = document.getElementById("noResults");
    const searchInput = document.getElementById("searchInput");
    const searchBtn = document.getElementById("searchBtn");
    const languageFilter = document.getElementById("languageFilter");
    const sortFilter = document.getElementById("sortFilter");
    const resetBtn = document.getElementById("resetFiltersBtn");
    const genreButtons = document.querySelectorAll(".genre");

    let allMovies = [];
    let selectedGenre = "All";

    function applyFilters() {
        const searchTerm = (searchInput?.value || "").trim().toLowerCase();
        const language = languageFilter ? languageFilter.value : "All";
        const sort = sortFilter ? sortFilter.value : "default";

        let filtered = allMovies.filter((m) => {
            const matchesSearch =
                !searchTerm ||
                String(m.title || "").toLowerCase().includes(searchTerm) ||
                String(m.genre || "").toLowerCase().includes(searchTerm);
            const matchesGenre =
                selectedGenre === "All" ||
                String(m.genre || "").toLowerCase().includes(selectedGenre.toLowerCase());
            const matchesLanguage =
                language === "All" ||
                String(m.language || "").toLowerCase() === language.toLowerCase();
            return matchesSearch && matchesGenre && matchesLanguage;
        });

        if (sort === "rating") {
            filtered = [...filtered].sort((a, b) => Number(b.rating) - Number(a.rating));
        } else if (sort === "az") {
            filtered = [...filtered].sort((a, b) => String(a.title).localeCompare(String(b.title)));
        }

        grid.innerHTML = "";
        filtered.forEach((movie) => {
            grid.appendChild(createMovieCard(movie, true));
        });

        if (countEl) {
            countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "Movie" : "Movies"}`;
        }
        if (noResultsEl) {
            noResultsEl.style.display = filtered.length === 0 ? "block" : "none";
        }
    }

    genreButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            genreButtons.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            selectedGenre = btn.dataset.genre || "All";
            applyFilters();
        });
    });

    if (searchInput) searchInput.addEventListener("input", applyFilters);
    if (searchBtn) searchBtn.addEventListener("click", applyFilters);
    if (languageFilter) languageFilter.addEventListener("change", applyFilters);
    if (sortFilter) sortFilter.addEventListener("change", applyFilters);

    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            if (searchInput) searchInput.value = "";
            if (languageFilter) languageFilter.value = "All";
            if (sortFilter) sortFilter.value = "default";
            selectedGenre = "All";
            genreButtons.forEach((b) => b.classList.toggle("active", b.dataset.genre === "All"));
            applyFilters();
        });
    }

    try {
        const movies = await apiRequest("/movies");
        allMovies = Array.isArray(movies) ? movies : [];
        applyFilters();
    } catch (err) {
        grid.innerHTML = `<p class="loading-state">Unable to load movies catalog. Start the Java backend on port 8080.</p>`;
        showToast(err.message || "Failed to load movies.", "error");
    }
}

const pageType = document.body.dataset.page;
if (pageType === "home") {
    initHomePage();
} else if (pageType === "movies") {
    initMoviesPage();
}
