import {
    apiRequest,
    escapeHTML,
    FALLBACK_POSTER,
    initNavbarAuth,
    resolvePosterUrl,
    showToast
} from "./api.js";

function getLocalToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatDateLabel(isoDate) {
    try {
        return new Date(isoDate + "T00:00:00").toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short"
        });
    } catch {
        return isoDate;
    }
}

async function initMovieDetails() {
    initNavbarAuth();

    const params = new URLSearchParams(window.location.search);
    let movieId = params.get("movieId") || localStorage.getItem("selectedMovieId");
    const fallbackTitle = localStorage.getItem("selectedMovie");

    const titleEl = document.getElementById("movieTitle");
    const posterEl = document.getElementById("moviePoster");
    const ratingEl = document.getElementById("movieRating");
    const genreEl = document.getElementById("movieGenre");
    const durationEl = document.getElementById("movieDuration");
    const languageEl = document.getElementById("movieLanguage");
    const descEl = document.getElementById("movieDescription");
    const theatreListEl = document.getElementById("theatreList");
    const dateInput = document.getElementById("bookingDate");
    const quickDatesEl = document.getElementById("quickDates");
    const showtimeListEl = document.getElementById("showtimeList");
    const ticketPriceEl = document.getElementById("ticketPrice");
    const selectedTheatreEl = document.getElementById("selectedTheatre");
    const continueBtn = document.getElementById("continueBtn");
    const errorEl = document.getElementById("errorMessage");

    const localToday = getLocalToday();
    dateInput.min = localToday;

    let movie = null;
    let shows = [];
    let theatres = [];
    let selectedTheatreId = null;
    let selectedShow = null;

    try {
        if (!movieId && fallbackTitle) {
            const allMovies = await apiRequest("/movies");
            const matched = (allMovies || []).find(
                (m) => m.title.toLowerCase() === fallbackTitle.toLowerCase()
            );
            if (matched) movieId = String(matched.id);
        }
        if (!movieId) {
            const allMovies = await apiRequest("/movies");
            if (Array.isArray(allMovies) && allMovies.length > 0) {
                movieId = String(allMovies[0].id);
            }
        }
        if (!movieId) {
            throw new Error("No movies available.");
        }

        const [movieData, movieShows, allTheatres] = await Promise.all([
            apiRequest(`/movies/${movieId}`),
            apiRequest(`/shows/movie/${movieId}`),
            apiRequest("/shows/theatres")
        ]);

        movie = movieData;
        shows = Array.isArray(movieShows) ? movieShows : [];
        theatres = Array.isArray(allTheatres) ? allTheatres : [];
    } catch (err) {
        titleEl.textContent = "Movie Not Found";
        descEl.textContent = err.message || "Please return to the movies page and select a movie.";
        posterEl.src = FALLBACK_POSTER;
        return;
    }

    localStorage.setItem("selectedMovieId", String(movie.id));
    localStorage.setItem("selectedMovie", movie.title);

    titleEl.textContent = movie.title;
    posterEl.src = resolvePosterUrl(movie.posterUrl);
    posterEl.alt = `${movie.title} poster`;
    posterEl.onerror = () => {
        posterEl.src = FALLBACK_POSTER;
    };
    ratingEl.textContent = `⭐ ${Number(movie.rating || 0).toFixed(1)}/10`;
    genreEl.textContent = movie.genre;
    durationEl.textContent = movie.duration;
    languageEl.textContent = movie.language;
    descEl.textContent = movie.description || "";

    const availableDates = [...new Set(shows.map((s) => s.showDate).filter((d) => d >= localToday))].sort();
    dateInput.value = availableDates[0] || localToday;

    if (theatres.length > 0) {
        selectedTheatreId = theatres[0].id;
    } else if (shows.length > 0) {
        selectedTheatreId = shows[0].theatre.id;
    }

    function renderTheatres() {
        theatreListEl.innerHTML = "";
        if (theatres.length === 0) {
            theatreListEl.innerHTML = `<p style="color:#a4a4b0;font-size:13px;">No theatres found.</p>`;
            return;
        }

        theatres.forEach((theatre) => {
            const label = document.createElement("label");
            const isSelected = Number(theatre.id) === Number(selectedTheatreId);
            label.className = `theatre-card ${isSelected ? "selected" : ""}`;
            label.innerHTML = `
                <input type="radio" name="theatre" value="${theatre.id}" ${isSelected ? "checked" : ""}>
                <div>
                    <h4>${escapeHTML(theatre.name)}</h4>
                    <p>${escapeHTML(theatre.location)}</p>
                    <p>${escapeHTML(theatre.facilities || "Standard Screens")}</p>
                    <p class="theatre-price">₹${theatre.basePrice} onwards</p>
                </div>
            `;

            label.querySelector("input").addEventListener("change", () => {
                selectedTheatreId = theatre.id;
                selectedShow = null;
                renderTheatres();
                renderShowtimes();
            });

            theatreListEl.appendChild(label);
        });
    }

    function renderQuickDates() {
        if (!quickDatesEl) return;
        quickDatesEl.innerHTML = "";
        availableDates.slice(0, 5).forEach((d) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `date-pill ${dateInput.value === d ? "active" : ""}`;
            btn.textContent = d === localToday ? `Today (${formatDateLabel(d)})` : formatDateLabel(d);
            btn.addEventListener("click", () => {
                dateInput.value = d;
                selectedShow = null;
                renderQuickDates();
                renderShowtimes();
            });
            quickDatesEl.appendChild(btn);
        });
    }

    function updateSummary() {
        const activeTheatre = theatres.find((t) => Number(t.id) === Number(selectedTheatreId));
        const displayPrice = selectedShow ? selectedShow.regularPrice : (activeTheatre ? activeTheatre.basePrice : 200);
        ticketPriceEl.textContent = `₹${displayPrice}`;
        selectedTheatreEl.textContent = activeTheatre
            ? `${activeTheatre.name}${selectedShow ? " • " + selectedShow.showTime : ""}`
            : "Select a theatre";
    }

    function renderShowtimes() {
        const chosenDate = dateInput.value;
        const matchingShows = shows.filter(
            (s) => Number(s.theatre.id) === Number(selectedTheatreId) && s.showDate === chosenDate
        );

        showtimeListEl.innerHTML = "";
        errorEl.style.display = "none";

        if (matchingShows.length === 0) {
            selectedShow = null;
            showtimeListEl.innerHTML = `<p style="color:#a4a4b0;font-size:13px;">No showtimes scheduled for this theatre and date. Try another date or theatre.</p>`;
            updateSummary();
            return;
        }

        matchingShows.forEach((show, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            const isSelected = selectedShow ? selectedShow.id === show.id : idx === 0;
            if (isSelected) {
                selectedShow = show;
            }
            btn.className = `showtime ${isSelected ? "selected" : ""}`;
            btn.textContent = show.showTime;

            btn.addEventListener("click", () => {
                selectedShow = show;
                document.querySelectorAll(".showtime").forEach((el) => el.classList.remove("selected"));
                btn.classList.add("selected");
                errorEl.style.display = "none";
                updateSummary();
            });

            showtimeListEl.appendChild(btn);
        });

        updateSummary();
    }

    dateInput.addEventListener("change", () => {
        if (dateInput.value && dateInput.value < localToday) {
            errorEl.textContent = "You cannot select a date in the past.";
            errorEl.style.display = "block";
            dateInput.value = localToday;
        }
        selectedShow = null;
        renderQuickDates();
        renderShowtimes();
    });

    continueBtn.addEventListener("click", () => {
        errorEl.style.display = "none";
        if (!selectedShow) {
            errorEl.textContent = "Please select a valid date and showtime before continuing.";
            errorEl.style.display = "block";
            showToast("Please select an available showtime.", "error");
            return;
        }

        const bookingDetails = {
            showId: selectedShow.id,
            movieId: movie.id,
            movie: movie.title,
            moviePoster: resolvePosterUrl(movie.posterUrl),
            poster: resolvePosterUrl(movie.posterUrl),
            theatre: selectedShow.theatre.name,
            theatreId: selectedShow.theatre.id,
            theatreLocation: selectedShow.theatre.location,
            date: selectedShow.showDate,
            showtime: selectedShow.showTime,
            ticketPrice: selectedShow.regularPrice,
            regularPrice: selectedShow.regularPrice,
            premiumPrice: selectedShow.premiumPrice,
            seats: []
        };

        localStorage.setItem("bookingDetails", JSON.stringify(bookingDetails));
        window.location.href = `seat-selection.html?showId=${encodeURIComponent(selectedShow.id)}`;
    });

    renderTheatres();
    renderQuickDates();
    renderShowtimes();
}

initMovieDetails();
