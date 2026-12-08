import fallbackPoster from "../assets/posters/fallback-poster.svg";
import kantaraPoster from "../assets/posters/kantara-poster.svg";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
export const FALLBACK_POSTER = fallbackPoster;

export function resolvePosterUrl(posterUrl) {
    if (!posterUrl) {
        return fallbackPoster;
    }
    if (posterUrl.includes("kantara-poster.svg")) {
        return kantaraPoster;
    }
    if (posterUrl.includes("fallback-poster.svg")) {
        return fallbackPoster;
    }
    return posterUrl;
}

export function getToken() {
    return localStorage.getItem("jwtToken") || "";
}

export function getCurrentUser() {
    try {
        const raw = localStorage.getItem("cineSmartUser");
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
        return null;
    }
}

export function setAuthSession(token, user) {
    if (token) {
        localStorage.setItem("jwtToken", token);
    }
    if (user) {
        localStorage.setItem("cineSmartUser", JSON.stringify(user));
        if (user.loyaltyPoints !== undefined && user.loyaltyPoints !== null) {
            localStorage.setItem("cineSmartPoints", String(user.loyaltyPoints));
        }
    }
}

export function clearAuthSession() {
    localStorage.removeItem("jwtToken");
    localStorage.removeItem("cineSmartUser");
}

export function isLoggedIn() {
    return Boolean(getToken() && getCurrentUser());
}

export function isAdmin() {
    const user = getCurrentUser();
    return Boolean(user && String(user.role).toUpperCase() === "ADMIN");
}

export function safeRedirectTarget(rawTarget, defaultTarget = "index.html") {
    if (!rawTarget || typeof rawTarget !== "string") {
        return defaultTarget;
    }
    const trimmed = rawTarget.trim();
    if (!trimmed || trimmed.includes("://") || trimmed.startsWith("//") || trimmed.startsWith("\\")) {
        return defaultTarget;
    }
    return trimmed;
}

export async function apiRequest(endpoint, method = "GET", body = null) {
    const token = getToken();
    const headers = { "Content-Type": "application/json" };
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const config = { method, headers };
    if (body !== null && body !== undefined) {
        config.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    const rawText = await response.text();
    let parsed = null;
    if (rawText) {
        try {
            parsed = JSON.parse(rawText);
        } catch {
            parsed = null;
        }
    }

    if (!response.ok) {
        const message = (parsed && (parsed.error || parsed.message)) || rawText || `Request failed (${response.status})`;
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }

    return parsed;
}

export function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

export function formatCurrency(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) {
        return "₹0";
    }
    return "₹" + num.toLocaleString("en-IN");
}

export function showToast(message, type = "info") {
    let toast = document.getElementById("cineToast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "cineToast";
        toast.className = "toast-banner";
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.remove("error", "show");
    if (type === "error") {
        toast.classList.add("error");
    }
    requestAnimationFrame(() => {
        toast.classList.add("show");
    });
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3400);
}

export function initNavbarAuth() {
    const container = document.getElementById("navButtons") || document.querySelector(".nav-buttons");
    if (!container) return;

    const user = getCurrentUser();
    const loggedIn = isLoggedIn();

    if (loggedIn && user) {
        const firstName = escapeHTML((user.fullName || user.email || "User").split(" ")[0]);
        const adminLink = isAdmin()
            ? `<a href="/admin/dashboard.html" class="btn btn-outline">Admin</a>`
            : "";

        container.innerHTML = `
            ${adminLink}
            <a href="/profile.html" class="nav-user-pill">👤 ${firstName}</a>
            <button type="button" class="btn btn-outline" id="navLogoutBtn">Logout</button>
        `;

        const logoutBtn = document.getElementById("navLogoutBtn");
        if (logoutBtn) {
            logoutBtn.addEventListener("click", () => {
                clearAuthSession();
                window.location.href = "/login.html";
            });
        }
    } else {
        container.innerHTML = `
            <a href="/login.html" class="btn btn-outline">Login</a>
            <a href="/register.html" class="btn btn-primary">Sign Up</a>
        `;
    }
}
