import {
    apiRequest,
    clearAuthSession,
    getCurrentUser,
    initNavbarAuth,
    isLoggedIn,
    safeRedirectTarget,
    setAuthSession,
    showToast
} from "./api.js";

function initLoginPage() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const errorEl = document.getElementById("errorMsg");
    const submitBtn = form.querySelector('button[type="submit"]');
    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get("redirect");

    document.querySelectorAll(".demo-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById("email").value = btn.dataset.email || "";
            document.getElementById("password").value = btn.dataset.password || "";
        });
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errorEl.style.display = "none";

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";

        try {
            const data = await apiRequest("/auth/login", "POST", { email, password });
            setAuthSession(data.token, data.user);

            if (redirectParam) {
                window.location.href = safeRedirectTarget(redirectParam, "index.html");
                return;
            }
            window.location.href = data.user.role === "ADMIN" ? "admin/dashboard.html" : "index.html";
        } catch (err) {
            errorEl.textContent = err.message || "Invalid email or password.";
            errorEl.style.display = "block";
            submitBtn.disabled = false;
            submitBtn.textContent = "Login →";
        }
    });
}

function initRegisterPage() {
    const form = document.getElementById("registerForm");
    if (!form) return;

    const errorEl = document.getElementById("errorMsg");
    const submitBtn = form.querySelector('button[type="submit"]');
    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get("redirect");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (errorEl) errorEl.style.display = "none";

        const payload = {
            fullName: document.getElementById("fullName").value.trim(),
            email: document.getElementById("email").value.trim(),
            phone: document.getElementById("phone").value.trim(),
            password: document.getElementById("password").value
        };

        submitBtn.disabled = true;
        submitBtn.textContent = "Creating Account...";

        try {
            const data = await apiRequest("/auth/register", "POST", payload);
            setAuthSession(data.token, data.user);
            showToast("Account created! You received 120 CineSmart Reward Points.");
            setTimeout(() => {
                window.location.href = safeRedirectTarget(redirectParam, "index.html");
            }, 600);
        } catch (err) {
            if (errorEl) {
                errorEl.textContent = err.message || "Unable to register account.";
                errorEl.style.display = "block";
            } else {
                showToast(err.message || "Unable to register account.", "error");
            }
            submitBtn.disabled = false;
            submitBtn.textContent = "Create Account →";
        }
    });
}

async function initProfilePage() {
    const profileRoot = document.getElementById("profilePage");
    if (!profileRoot) return;

    initNavbarAuth();

    if (!isLoggedIn()) {
        window.location.href = "login.html?redirect=profile.html";
        return;
    }

    const editForm = document.getElementById("editForm");
    const editToggleBtn = document.getElementById("editProfileBtn");
    const cancelEditBtn = document.getElementById("cancelEditBtn");
    const logoutBtn = document.getElementById("logoutBtn");

    function renderProfile(user, bookings) {
        document.getElementById("uName").textContent = user.fullName || "CineSmart User";
        document.getElementById("uEmail").textContent = user.email || "Not provided";
        document.getElementById("uPhone").textContent = user.phone || "Not provided";
        document.getElementById("uPoints").textContent = `${user.loyaltyPoints ?? 0} Points`;

        const confirmed = bookings.filter((b) => b.bookingStatus !== "CANCELLED");
        const totalTickets = confirmed.reduce((sum, b) => {
            const count = Array.isArray(b.seats) ? b.seats.length : Number(b.seatCount) || 0;
            return sum + count;
        }, 0);

        document.getElementById("totalBookings").textContent = String(bookings.length);
        document.getElementById("confirmedBookings").textContent = String(confirmed.length);
        document.getElementById("totalTickets").textContent = String(totalTickets);
    }

    async function loadProfileData() {
        try {
            const [profile, bookings] = await Promise.all([
                apiRequest("/users/me"),
                apiRequest("/bookings/my")
            ]);
            setAuthSession(null, profile);
            renderProfile(profile, Array.isArray(bookings) ? bookings : []);
        } catch (err) {
            if (err.status === 401) {
                clearAuthSession();
                window.location.href = "login.html?redirect=profile.html";
                return;
            }
            const cachedUser = getCurrentUser();
            if (cachedUser) {
                renderProfile(cachedUser, []);
            }
            showToast(err.message || "Could not refresh profile from server.", "error");
        }
    }

    if (editToggleBtn) {
        editToggleBtn.addEventListener("click", () => {
            const user = getCurrentUser() || {};
            document.getElementById("editName").value = user.fullName || "";
            document.getElementById("editEmail").value = user.email || "";
            document.getElementById("editPhone").value = user.phone || "";
            editForm.classList.toggle("show");
        });
    }

    if (cancelEditBtn) {
        cancelEditBtn.addEventListener("click", () => {
            editForm.classList.remove("show");
        });
    }

    if (editForm) {
        editForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fullName = document.getElementById("editName").value.trim();
            const email = document.getElementById("editEmail").value.trim();
            const phone = document.getElementById("editPhone").value.trim();

            try {
                const updated = await apiRequest("/users/me", "PUT", { fullName, email, phone });
                setAuthSession(updated.token || null, updated);
                editForm.classList.remove("show");
                initNavbarAuth();
                await loadProfileData();
                showToast("Profile updated successfully!");
            } catch (err) {
                showToast(err.message || "Failed to update profile.", "error");
            }
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            clearAuthSession();
            window.location.href = "login.html";
        });
    }

    await loadProfileData();
}

const pageType = document.body.dataset.page;
if (pageType === "login") {
    initLoginPage();
} else if (pageType === "register") {
    initRegisterPage();
} else if (pageType === "profile") {
    initProfilePage();
}
