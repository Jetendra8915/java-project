import {
    apiRequest,
    escapeHTML,
    initNavbarAuth,
    resolvePosterUrl,
    showToast
} from "./api.js";

const ROWS = ["A", "B", "C", "D", "E", "F"];
const MAX_SEATS = 6;

async function initSeatSelection() {
    initNavbarAuth();

    const params = new URLSearchParams(window.location.search);
    let savedDetails = {};
    try {
        savedDetails = JSON.parse(localStorage.getItem("bookingDetails") || "{}");
    } catch {
        savedDetails = {};
    }

    let currentShowId = Number(params.get("showId") || savedDetails.showId || 0);
    if (!currentShowId) {
        window.location.href = "movies.html";
        return;
    }

    const movieNameEl = document.getElementById("movieName");
    const movieGenreEl = document.getElementById("movieGenre");
    const theatreNameEl = document.getElementById("theatreName");
    const dateInput = document.getElementById("bookingDate");
    const showtimesContainer = document.getElementById("showtimesContainer");
    const seatLayoutEl = document.getElementById("seatLayout");
    const priceNoteEl = document.getElementById("priceNote");
    const summaryMovieEl = document.getElementById("summaryMovie");
    const summaryTheatreEl = document.getElementById("summaryTheatre");
    const summaryDateEl = document.getElementById("summaryDate");
    const summaryTimeEl = document.getElementById("summaryTime");
    const summarySeatsEl = document.getElementById("summarySeats");
    const seatCountEl = document.getElementById("seatCount");
    const ticketTotalEl = document.getElementById("ticketTotal");
    const grandTotalEl = document.getElementById("grandTotal");
    const continueBtn = document.getElementById("continueButton");
    const errorEl = document.getElementById("errorMessage");
    const recommendBtn = document.getElementById("recommendBtn");
    const preview3dBtn = document.getElementById("preview3dBtn");

    let currentShow = null;
    let seats = [];
    let seatMapByNumber = new Map();
    let selectedSeats =
        Number(savedDetails.showId) === currentShowId && Array.isArray(savedDetails.seats)
            ? [...savedDetails.seats]
            : [];

    async function loadShowAndSeats(showId) {
        currentShowId = Number(showId);
        seatLayoutEl.innerHTML = `<p style="color:#a4a4b0;padding:24px;">Loading auditorium seats...</p>`;

        try {
            const [showData, seatList] = await Promise.all([
                apiRequest(`/shows/${currentShowId}`),
                apiRequest(`/shows/${currentShowId}/seats`)
            ]);

            currentShow = showData;
            seats = Array.isArray(seatList) ? seatList : [];
            seatMapByNumber = new Map(seats.map((s) => [s.seatNumber, s]));

            selectedSeats = selectedSeats.filter((num) => {
                const seatObj = seatMapByNumber.get(num);
                return seatObj && seatObj.status === "AVAILABLE";
            });

            renderShowMetadata();
            await renderSiblingShowtimes();
            renderSeatLayout();
            updateSummary();
        } catch (err) {
            showToast(err.message || "Failed to load seat map.", "error");
            seatLayoutEl.innerHTML = `<p style="color:#ff7777;padding:20px;">Unable to load seats for this show.</p>`;
        }
    }

    function renderShowMetadata() {
        movieNameEl.textContent = currentShow.movie.title;
        movieGenreEl.textContent = `${currentShow.movie.genre} • ${currentShow.movie.duration}`;
        theatreNameEl.textContent = `${currentShow.theatre.name} (${currentShow.screenName || "Audi 1"})`;

        const today = new Date().toISOString().slice(0, 10);
        dateInput.min = today;
        dateInput.value = currentShow.showDate;

        priceNoteEl.innerHTML =
            `Regular Seats (Rows A–D): ₹${currentShow.regularPrice} per seat<br>` +
            `Premium Seats (Rows E–F): ₹${currentShow.premiumPrice} per seat`;

        summaryMovieEl.textContent = currentShow.movie.title;
        summaryTheatreEl.textContent = currentShow.theatre.name;
        summaryDateEl.textContent = currentShow.showDate;
        summaryTimeEl.textContent = currentShow.showTime;
    }

    async function renderSiblingShowtimes() {
        showtimesContainer.innerHTML = "";
        try {
            const dayShows = await apiRequest(
                `/shows/movie/${currentShow.movie.id}?date=${encodeURIComponent(currentShow.showDate)}`
            );
            const theatreShows = (dayShows || []).filter(
                (s) => Number(s.theatre.id) === Number(currentShow.theatre.id)
            );

            theatreShows.forEach((show) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `showtime-btn ${Number(show.id) === currentShowId ? "active" : ""}`;
                btn.textContent = show.showTime;
                btn.addEventListener("click", () => {
                    if (Number(show.id) === currentShowId) return;
                    selectedSeats = [];
                    history.replaceState(null, "", `seat-selection.html?showId=${show.id}`);
                    loadShowAndSeats(show.id);
                });
                showtimesContainer.appendChild(btn);
            });
        } catch {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "showtime-btn active";
            btn.textContent = currentShow.showTime;
            showtimesContainer.appendChild(btn);
        }
    }

    function renderSeatLayout() {
        seatLayoutEl.innerHTML = "";

        ROWS.forEach((rowLabel) => {
            const rowSeats = seats
                .filter((s) => s.rowLabel === rowLabel)
                .sort((a, b) => a.seatCol - b.seatCol);

            const rowElement = document.createElement("div");
            rowElement.className = "seat-row";

            const leftLabel = document.createElement("span");
            leftLabel.className = "row-label";
            leftLabel.textContent = rowLabel;
            rowElement.appendChild(leftLabel);

            rowSeats.forEach((seatObj) => {
                if (seatObj.seatCol === 6) {
                    const aisle = document.createElement("div");
                    aisle.className = "aisle";
                    rowElement.appendChild(aisle);
                }

                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "seat";
                btn.textContent = String(seatObj.seatCol);
                btn.dataset.seat = seatObj.seatNumber;

                if (seatObj.seatType === "PREMIUM") {
                    btn.classList.add("premium");
                }

                if (seatObj.status !== "AVAILABLE") {
                    btn.classList.add("occupied");
                    btn.disabled = true;
                    btn.title = `${seatObj.seatNumber} — Already booked`;
                } else {
                    btn.title = `${seatObj.seatNumber} (${seatObj.seatType} • ₹${seatObj.price})`;
                    if (selectedSeats.includes(seatObj.seatNumber)) {
                        btn.classList.add("selected");
                    }
                    btn.addEventListener("click", () => toggleSeat(seatObj.seatNumber));
                }

                rowElement.appendChild(btn);
            });

            const rightLabel = document.createElement("span");
            rightLabel.className = "row-label";
            rightLabel.textContent = rowLabel;
            rowElement.appendChild(rightLabel);

            seatLayoutEl.appendChild(rowElement);
        });
    }

    function toggleSeat(seatNumber) {
        errorEl.style.display = "none";
        const idx = selectedSeats.indexOf(seatNumber);
        if (idx !== -1) {
            selectedSeats.splice(idx, 1);
        } else {
            if (selectedSeats.length >= MAX_SEATS) {
                showToast("You can select a maximum of 6 seats per booking.", "error");
                return;
            }
            selectedSeats.push(seatNumber);
        }

        document.querySelectorAll(".seat").forEach((btn) => {
            btn.classList.toggle("selected", selectedSeats.includes(btn.dataset.seat));
        });
        updateSummary();
    }

    function calculateSeatTotal() {
        return selectedSeats.reduce((sum, num) => {
            const seatObj = seatMapByNumber.get(num);
            return sum + (seatObj ? Number(seatObj.price) : 0);
        }, 0);
    }

    function updateSummary() {
        const total = calculateSeatTotal();
        summaryDateEl.textContent = currentShow ? currentShow.showDate : "Not selected";
        summaryTimeEl.textContent = currentShow ? currentShow.showTime : "Not selected";
        summarySeatsEl.textContent = selectedSeats.length ? selectedSeats.join(", ") : "None";
        seatCountEl.textContent = String(selectedSeats.length);
        ticketTotalEl.textContent = `₹${total}`;
        grandTotalEl.textContent = `₹${total}`;
        continueBtn.disabled = selectedSeats.length === 0;
    }

    function persistCurrentSelection() {
        const payload = {
            showId: currentShow.id,
            movieId: currentShow.movie.id,
            movie: currentShow.movie.title,
            moviePoster: resolvePosterUrl(currentShow.movie.posterUrl),
            poster: resolvePosterUrl(currentShow.movie.posterUrl),
            theatre: currentShow.theatre.name,
            theatreLocation: currentShow.theatre.location,
            date: currentShow.showDate,
            showtime: currentShow.showTime,
            seats: [...selectedSeats],
            ticketPrice: currentShow.regularPrice,
            regularPrice: currentShow.regularPrice,
            premiumPrice: currentShow.premiumPrice,
            seatTotal: calculateSeatTotal()
        };
        localStorage.setItem("bookingDetails", JSON.stringify(payload));
        return payload;
    }

    dateInput.addEventListener("change", async () => {
        if (!currentShow || !dateInput.value) return;
        try {
            const dateShows = await apiRequest(
                `/shows/movie/${currentShow.movie.id}?date=${encodeURIComponent(dateInput.value)}`
            );
            const matching = (dateShows || []).filter(
                (s) => Number(s.theatre.id) === Number(currentShow.theatre.id)
            );
            if (matching.length === 0) {
                showToast("No shows found for that date at this theatre.", "error");
                dateInput.value = currentShow.showDate;
                return;
            }
            const sameTime = matching.find((s) => s.showTime === currentShow.showTime) || matching[0];
            selectedSeats = [];
            history.replaceState(null, "", `seat-selection.html?showId=${sameTime.id}`);
            await loadShowAndSeats(sameTime.id);
        } catch (err) {
            showToast(err.message || "Unable to switch date.", "error");
        }
    });

    if (recommendBtn) {
        recommendBtn.addEventListener("click", async () => {
            const count = selectedSeats.length > 0 ? selectedSeats.length : 2;
            try {
                const res = await apiRequest(`/shows/${currentShowId}/recommend?count=${count}`);
                selectedSeats = Array.isArray(res.recommendedSeats) ? res.recommendedSeats : [];
                renderSeatLayout();
                updateSummary();
                showToast(`CineSmart recommends: ${selectedSeats.join(", ")}`);
            } catch (err) {
                showToast(err.message || "No adjacent seats available for this group size.", "error");
            }
        });
    }

    if (preview3dBtn) {
        preview3dBtn.addEventListener("click", () => {
            if (!currentShow) return;
            persistCurrentSelection();
            const occupied = seats
                .filter((s) => s.status !== "AVAILABLE")
                .map((s) => s.seatNumber);

            localStorage.setItem(
                "previewSeats",
                JSON.stringify({
                    selected: selectedSeats,
                    occupied
                })
            );
            window.location.href = `theatre-3d.html?showId=${encodeURIComponent(currentShowId)}`;
        });
    }

    continueBtn.addEventListener("click", () => {
        if (selectedSeats.length === 0) {
            errorEl.textContent = "Please select at least one seat.";
            errorEl.style.display = "block";
            return;
        }
        persistCurrentSelection();
        window.location.href = "checkout.html";
    });

    await loadShowAndSeats(currentShowId);
}

initSeatSelection();
