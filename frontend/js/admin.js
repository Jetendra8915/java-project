import {
    apiRequest,
    clearAuthSession,
    escapeHTML,
    formatCurrency,
    isAdmin,
    isLoggedIn,
    showToast
} from "./api.js";

function guardAdminAccess() {
    if (!isLoggedIn() || !isAdmin()) {
        window.location.href = "../login.html?redirect=admin/dashboard.html";
        return false;
    }

    const logoutBtn = document.getElementById("adminLogoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            clearAuthSession();
            window.location.href = "../login.html";
        });
    }
    return true;
}

async function initDashboard() {
    try {
        const [stats, bookings] = await Promise.all([
            apiRequest("/admin/dashboard"),
            apiRequest("/admin/bookings")
        ]);

        document.getElementById("totalBookings").textContent = String(stats.totalBookings ?? 0);
        document.getElementById("totalRevenue").textContent = formatCurrency(stats.totalRevenue ?? 0);
        document.getElementById("activeMovies").textContent = String(stats.activeMovies ?? 0);
        document.getElementById("partnerTheatres").textContent = String(stats.partnerTheatres ?? 0);

        const showsEl = document.getElementById("scheduledShows");
        if (showsEl) showsEl.textContent = String(stats.scheduledShows ?? 0);

        const recentBody = document.getElementById("recentBookingsTable");
        if (recentBody) {
            const recent = Array.isArray(bookings) ? bookings.slice(0, 6) : [];
            if (recent.length === 0) {
                recentBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#888;">No bookings yet.</td></tr>`;
            } else {
                recentBody.innerHTML = recent.map((b) => `
                    <tr>
                        <td style="color:#f5b942;">${escapeHTML(b.bookingCode)}</td>
                        <td>${escapeHTML(b.customerName || b.customerEmail)}</td>
                        <td><strong>${escapeHTML(b.movie)}</strong></td>
                        <td>${escapeHTML(b.theatre)}</td>
                        <td>${formatCurrency(b.totalAmount)}</td>
                        <td><span class="status-pill ${b.bookingStatus === "CANCELLED" ? "cancelled" : ""}">${escapeHTML(b.bookingStatus)}</span></td>
                    </tr>
                `).join("");
            }
        }
    } catch (err) {
        showToast(err.message || "Failed to load dashboard metrics.", "error");
    }
}

async function initManageMovies() {
    const form = document.getElementById("addMovieForm");
    const tbody = document.getElementById("movieTable");
    const submitBtn = document.getElementById("movieSubmitBtn");
    const cancelEditBtn = document.getElementById("cancelMovieEditBtn");

    let editingId = null;

    async function loadMovies() {
        try {
            const movies = await apiRequest("/movies");
            renderMovies(Array.isArray(movies) ? movies : []);
        } catch (err) {
            showToast(err.message || "Failed to load movies.", "error");
        }
    }

    function resetMovieForm() {
        editingId = null;
        form.reset();
        submitBtn.textContent = "+ Add Movie";
        if (cancelEditBtn) cancelEditBtn.style.display = "none";
    }

    function renderMovies(movies) {
        if (movies.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#888;">No movies found.</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        movies.forEach((m) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${escapeHTML(m.title)}</strong></td>
                <td>${escapeHTML(m.genre)}</td>
                <td>${escapeHTML(m.language)}</td>
                <td>${escapeHTML(m.duration)}</td>
                <td style="color:#f5b942;">⭐ ${Number(m.rating || 0).toFixed(1)}</td>
                <td>
                    <button type="button" class="btn-sm-edit">Edit</button>
                    <button type="button" class="btn-sm-danger">Delete</button>
                </td>
            `;

            tr.querySelector(".btn-sm-edit").addEventListener("click", () => {
                editingId = m.id;
                document.getElementById("mTitle").value = m.title || "";
                document.getElementById("mGenre").value = m.genre || "";
                document.getElementById("mLang").value = m.language || "";
                document.getElementById("mDuration").value = m.duration || "";
                document.getElementById("mRating").value = m.rating ?? "";
                const posterInput = document.getElementById("mPoster");
                if (posterInput) posterInput.value = m.posterUrl || "";
                const trendingInput = document.getElementById("mTrending");
                if (trendingInput) trendingInput.checked = Boolean(m.trending);

                submitBtn.textContent = "Update Movie";
                if (cancelEditBtn) cancelEditBtn.style.display = "inline-block";
            });

            tr.querySelector(".btn-sm-danger").addEventListener("click", async () => {
                if (!window.confirm(`Delete "${m.title}" and its unbooked showtimes?`)) return;
                try {
                    await apiRequest(`/admin/movies/${m.id}`, "DELETE");
                    showToast("Movie deleted.");
                    await loadMovies();
                } catch (err) {
                    showToast(err.message || "Unable to delete movie.", "error");
                }
            });

            tbody.appendChild(tr);
        });
    }

    if (cancelEditBtn) {
        cancelEditBtn.addEventListener("click", resetMovieForm);
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            title: document.getElementById("mTitle").value.trim(),
            genre: document.getElementById("mGenre").value.trim(),
            language: document.getElementById("mLang").value.trim(),
            duration: document.getElementById("mDuration").value.trim(),
            rating: Number(document.getElementById("mRating").value),
            posterUrl: document.getElementById("mPoster")?.value.trim() || "",
            trending: Boolean(document.getElementById("mTrending")?.checked)
        };

        try {
            if (editingId) {
                await apiRequest(`/admin/movies/${editingId}`, "PUT", payload);
                showToast("Movie updated successfully.");
            } else {
                await apiRequest("/admin/movies", "POST", payload);
                showToast("Movie added to catalog.");
            }
            resetMovieForm();
            await loadMovies();
        } catch (err) {
            showToast(err.message || "Failed to save movie.", "error");
        }
    });

    await loadMovies();
}

async function initManageShows() {
    const form = document.getElementById("showForm");
    const movieSelect = document.getElementById("sMovie");
    const theatreSelect = document.getElementById("sTheatre");
    const dateInput = document.getElementById("sDate");
    const tbody = document.getElementById("showTable");

    const today = new Date().toISOString().slice(0, 10);
    if (dateInput) {
        dateInput.min = today;
        dateInput.value = today;
    }

    async function loadDropdowns() {
        const [movies, theatres] = await Promise.all([
            apiRequest("/movies"),
            apiRequest("/shows/theatres")
        ]);

        movieSelect.innerHTML = (movies || [])
            .map((m) => `<option value="${m.id}">${escapeHTML(m.title)} (${escapeHTML(m.language)})</option>`)
            .join("");

        theatreSelect.innerHTML = (theatres || [])
            .map((t) => `<option value="${t.id}" data-price="${t.basePrice}">${escapeHTML(t.name)} — ₹${t.basePrice}</option>`)
            .join("");
    }

    async function loadShows() {
        try {
            const shows = await apiRequest("/shows");
            renderShows(Array.isArray(shows) ? shows : []);
        } catch (err) {
            showToast(err.message || "Failed to load shows.", "error");
        }
    }

    function renderShows(shows) {
        if (shows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#888;">No scheduled shows yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        shows.forEach((s) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${escapeHTML(s.movie?.title)}</strong></td>
                <td>${escapeHTML(s.theatre?.name)}</td>
                <td>${escapeHTML(s.showDate)}</td>
                <td>${escapeHTML(s.showTime)}</td>
                <td style="color:#f5b942;">₹${s.regularPrice} / ₹${s.premiumPrice}</td>
                <td><button type="button" class="btn-sm-danger">Delete</button></td>
            `;

            tr.querySelector(".btn-sm-danger").addEventListener("click", async () => {
                if (!window.confirm(`Delete show for ${s.movie?.title} at ${s.showTime}?`)) return;
                try {
                    await apiRequest(`/admin/shows/${s.id}`, "DELETE");
                    showToast("Show deleted.");
                    await loadShows();
                } catch (err) {
                    showToast(err.message || "Unable to delete show.", "error");
                }
            });

            tbody.appendChild(tr);
        });
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            movieId: Number(movieSelect.value),
            theatreId: Number(theatreSelect.value),
            showDate: dateInput.value,
            showTime: document.getElementById("sTime").value,
            regularPrice: Number(document.getElementById("sPrice").value)
        };

        try {
            await apiRequest("/admin/shows", "POST", payload);
            showToast("Show scheduled with 60 seats initialized!");
            await loadShows();
        } catch (err) {
            showToast(err.message || "Failed to schedule show.", "error");
        }
    });

    try {
        await loadDropdowns();
        await loadShows();
    } catch (err) {
        showToast(err.message || "Unable to load show manager data.", "error");
    }
}

async function initManageBookings() {
    const tbody = document.getElementById("adminBookingsTable");

    async function loadBookings() {
        try {
            const bookings = await apiRequest("/admin/bookings");
            renderBookings(Array.isArray(bookings) ? bookings : []);
        } catch (err) {
            showToast(err.message || "Failed to load customer bookings.", "error");
        }
    }

    function renderBookings(bookings) {
        if (bookings.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#888;padding:25px;">No bookings recorded yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = "";
        bookings.forEach((b) => {
            const isCancelled = b.bookingStatus === "CANCELLED";
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td style="color:#f5b942;">${escapeHTML(b.bookingCode)}</td>
                <td>${escapeHTML(b.customerName || "")}<br><span style="font-size:11px;color:#888;">${escapeHTML(b.customerEmail || "")}</span></td>
                <td><strong>${escapeHTML(b.movie)}</strong></td>
                <td>${escapeHTML(b.theatre)}<br><span style="font-size:11px;color:#888;">${escapeHTML(b.date)} • ${escapeHTML(b.showtime)}</span></td>
                <td>${escapeHTML((b.seats || []).join(", "))}</td>
                <td>${formatCurrency(b.totalAmount)}</td>
                <td><span class="status-pill ${isCancelled ? "cancelled" : ""}">${escapeHTML(b.bookingStatus)}</span></td>
                <td>${!isCancelled ? `<button type="button" class="btn-sm-danger">Cancel</button>` : `<span style="color:#666;font-size:12px;">—</span>`}</td>
            `;

            const cancelBtn = tr.querySelector(".btn-sm-danger");
            if (cancelBtn) {
                cancelBtn.addEventListener("click", async () => {
                    if (!window.confirm(`Cancel booking ${b.bookingCode}?`)) return;
                    try {
                        await apiRequest(`/admin/bookings/${b.id}/cancel`, "PUT");
                        showToast(`Booking ${b.bookingCode} cancelled.`);
                        await loadBookings();
                    } catch (err) {
                        showToast(err.message || "Failed to cancel booking.", "error");
                    }
                });
            }

            tbody.appendChild(tr);
        });
    }

    await loadBookings();
}

if (guardAdminAccess()) {
    const adminPage = document.body.dataset.adminPage;
    if (adminPage === "dashboard") initDashboard();
    if (adminPage === "movies") initManageMovies();
    if (adminPage === "shows") initManageShows();
    if (adminPage === "bookings") initManageBookings();
}
