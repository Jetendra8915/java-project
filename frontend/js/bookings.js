import {
    apiRequest,
    escapeHTML,
    formatCurrency,
    initNavbarAuth,
    isLoggedIn,
    showToast
} from "./api.js";

function formatDisplayDate(isoDate) {
    if (!isoDate) return "Not available";
    try {
        return new Date(isoDate + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    } catch {
        return isoDate;
    }
}

async function initMyBookingsPage() {
    initNavbarAuth();

    if (!isLoggedIn()) {
        window.location.href = "login.html?redirect=my-bookings.html";
        return;
    }

    const listEl = document.getElementById("bookingsList");
    listEl.innerHTML = `<p style="color:#a4a4b0;">Loading your bookings...</p>`;

    async function loadBookings() {
        try {
            const bookings = await apiRequest("/bookings/my");
            renderBookingsList(Array.isArray(bookings) ? bookings : []);
        } catch (err) {
            listEl.innerHTML = `
                <div class="empty-state">
                    <h3>Unable to Load Bookings</h3>
                    <p>${escapeHTML(err.message || "Please try again shortly.")}</p>
                    <a href="movies.html" class="btn btn-primary">Explore Movies →</a>
                </div>
            `;
        }
    }

    function renderBookingsList(bookings) {
        if (bookings.length === 0) {
            listEl.innerHTML = `
                <div class="empty-state">
                    <h3>No Bookings Yet</h3>
                    <p>You haven't booked any movie tickets yet. Start exploring movies!</p>
                    <a href="movies.html" class="btn btn-primary">Explore Movies →</a>
                </div>
            `;
            return;
        }

        listEl.innerHTML = "";
        bookings.forEach((booking) => {
            const status = booking.bookingStatus || "CONFIRMED";
            const isCancelled = status === "CANCELLED";
            const seats = Array.isArray(booking.seats) ? booking.seats.join(", ") : "Not available";
            const foodItems = Array.isArray(booking.food) ? booking.food : (booking.foodItems || []);

            const foodHTML = foodItems.length > 0
                ? foodItems.map((item) => `
                    <div>${escapeHTML(item.name)} × ${escapeHTML(item.quantity)} — ${formatCurrency(item.subtotal)}</div>
                `).join("")
                : "No food items";

            const card = document.createElement("div");
            card.className = "booking-card";
            card.innerHTML = `
                <div>
                    <span class="badge ${isCancelled ? "cancelled" : ""}">${escapeHTML(status)}</span>
                    <h3>${escapeHTML(booking.movie)}</h3>
                    <p><strong>Booking ID:</strong> ${escapeHTML(booking.bookingCode || booking.bookingId)}</p>
                    <p><strong>Theatre:</strong> ${escapeHTML(booking.theatre)}</p>
                    <p><strong>Date:</strong> ${escapeHTML(booking.date)}</p>
                    <p><strong>Showtime:</strong> ${escapeHTML(booking.showtime)}</p>
                    <p><strong>Seats:</strong> ${escapeHTML(seats)}</p>
                    <p><strong>Total Amount:</strong> ${formatCurrency(booking.totalAmount)}</p>
                    <div class="booking-extra">
                        <p><strong>Food Orders:</strong></p>
                        <div class="food-list">${foodHTML}</div>
                        <p><strong>Payment:</strong> ${escapeHTML(
                            booking.paymentStatus === "DEMO_CONFIRMED"
                                ? `Demo Payment Confirmed (${booking.paymentMethod || "Demo"})`
                                : (booking.paymentStatus || "Confirmed")
                        )}</p>
                    </div>
                </div>
                <div class="booking-actions">
                    <button type="button" class="btn btn-primary view-ticket-btn">View E-Ticket</button>
                    ${!isCancelled ? `<button type="button" class="btn btn-danger cancel-booking-btn">Cancel Booking</button>` : ""}
                </div>
            `;

            card.querySelector(".view-ticket-btn").addEventListener("click", () => {
                localStorage.setItem("currentBooking", JSON.stringify(booking));
                window.location.href = `booking-success.html?bookingId=${encodeURIComponent(booking.bookingCode || booking.id)}`;
            });

            const cancelBtn = card.querySelector(".cancel-booking-btn");
            if (cancelBtn) {
                cancelBtn.addEventListener("click", async () => {
                    const confirmed = window.confirm("Are you sure you want to cancel this booking? Your seats will be released.");
                    if (!confirmed) return;
                    cancelBtn.disabled = true;
                    try {
                        const updated = await apiRequest(`/bookings/${booking.id}/cancel`, "PUT");
                        if (updated && updated.updatedUserPoints !== undefined) {
                            localStorage.setItem("cineSmartPoints", String(updated.updatedUserPoints));
                        }
                        showToast("Booking cancelled and seats released.");
                        await loadBookings();
                    } catch (err) {
                        showToast(err.message || "Failed to cancel booking.", "error");
                        cancelBtn.disabled = false;
                    }
                });
            }

            listEl.appendChild(card);
        });
    }

    await loadBookings();
}

async function initBookingSuccessPage() {
    initNavbarAuth();

    const ticketContent = document.getElementById("ticketContent");
    const printBtn = document.getElementById("printTicketBtn");
    if (printBtn) {
        printBtn.addEventListener("click", () => window.print());
    }

    const params = new URLSearchParams(window.location.search);
    const bookingIdParam = params.get("bookingId");

    let booking = null;
    if (bookingIdParam && isLoggedIn()) {
        try {
            booking = await apiRequest(`/bookings/${encodeURIComponent(bookingIdParam)}`);
            localStorage.setItem("currentBooking", JSON.stringify(booking));
        } catch {
            booking = null;
        }
    }

    if (!booking) {
        try {
            booking = JSON.parse(localStorage.getItem("currentBooking") || "null");
        } catch {
            booking = null;
        }
    }

    if (!booking) {
        ticketContent.innerHTML = `
            <div class="ticket">
                <div class="empty-state">
                    <h2>No Booking Found</h2>
                    <p>Please book a movie ticket first.</p>
                    <a href="movies.html" class="btn btn-primary">Browse Movies →</a>
                </div>
            </div>
        `;
        return;
    }

    const foodItems = booking.foodItems || booking.food || [];
    const seats = booking.seats || [];
    const foodHTML = foodItems.length > 0
        ? foodItems.map((item) => `
            <div class="ticket-food-item">
                <span>${escapeHTML(item.name)} × ${escapeHTML(item.quantity)}</span>
                <span>₹${Number(item.price) * Number(item.quantity)}</span>
            </div>
        `).join("")
        : `<p style="color:#999;font-size:13px;">No food items ordered.</p>`;

    const ticketTotal = Number(booking.ticketTotal || booking.seatTotal || 0);
    const foodTotal = Number(booking.foodTotal || 0);
    const convenienceFee = Number(booking.convenienceFee || 0);
    const gst = Number(booking.gst ?? booking.tax ?? 0);
    const discount = Number(booking.discount ?? booking.rewardDiscount ?? 0);
    const totalAmount = Number(booking.totalAmount ?? (ticketTotal + foodTotal + convenienceFee + gst - discount));

    ticketContent.innerHTML = `
        <div class="ticket">
            <div class="ticket-top">
                <div>
                    <h2>${escapeHTML(booking.movie || "Movie Ticket")}</h2>
                    <p class="booking-id">
                        Booking ID: <span>${escapeHTML(booking.bookingCode || booking.bookingId || "N/A")}</span>
                    </p>
                </div>
                <span class="badge ${booking.bookingStatus === "CANCELLED" ? "cancelled" : ""}">
                    ${escapeHTML(booking.bookingStatus || "CONFIRMED")}
                </span>
            </div>
            <div class="ticket-body">
                <div class="details-grid">
                    <div>
                        <p class="detail-label">THEATRE</p>
                        <p class="detail-value">${escapeHTML(booking.theatre || "Not available")}</p>
                    </div>
                    <div>
                        <p class="detail-label">DATE</p>
                        <p class="detail-value">${escapeHTML(formatDisplayDate(booking.date))}</p>
                    </div>
                    <div>
                        <p class="detail-label">SHOW TIME</p>
                        <p class="detail-value">${escapeHTML(booking.showtime || "Not available")}</p>
                    </div>
                    <div>
                        <p class="detail-label">SEATS</p>
                        <p class="detail-value">${escapeHTML(seats.join(", ") || "Not available")}</p>
                    </div>
                    <div>
                        <p class="detail-label">NUMBER OF TICKETS</p>
                        <p class="detail-value">${seats.length}</p>
                    </div>
                    <div>
                        <p class="detail-label">PAYMENT STATUS</p>
                        <p class="detail-value payment-status">${escapeHTML(booking.paymentStatus || "DEMO_CONFIRMED")}</p>
                    </div>
                </div>

                <h3 class="ticket-section-title">Food Orders</h3>
                ${foodHTML}

                <h3 class="ticket-section-title">Payment Summary</h3>
                <div class="price-row"><span>Ticket Amount</span><span>₹${ticketTotal.toFixed(2)}</span></div>
                <div class="price-row"><span>Food Amount</span><span>₹${foodTotal.toFixed(2)}</span></div>
                <div class="price-row"><span>Convenience Fee</span><span>₹${convenienceFee.toFixed(2)}</span></div>
                <div class="price-row"><span>GST (18% on fee)</span><span>₹${gst.toFixed(2)}</span></div>
                <div class="price-row"><span>Rewards Discount</span><span>-₹${discount.toFixed(2)}</span></div>
                <div class="price-row ticket-total-row"><span>Total Paid</span><span>₹${totalAmount.toFixed(2)}</span></div>
                <div class="price-row"><span>Payment Method</span><span>${escapeHTML(booking.paymentMethod || "Demo")}</span></div>
                ${booking.pointsEarned ? `<div class="price-row"><span>Reward Points Earned</span><span style="color:#38c98b;">+${booking.pointsEarned} pts</span></div>` : ""}
            </div>
            <div class="ticket-footer">
                Thank you for choosing CineSmart! Enjoy your movie experience.<br><br>
                <strong>Present this E-Ticket code at the auditorium entrance.</strong>
            </div>
        </div>
    `;
}

const pageType = document.body.dataset.page;
if (pageType === "my-bookings") {
    initMyBookingsPage();
} else if (pageType === "booking-success") {
    initBookingSuccessPage();
}
