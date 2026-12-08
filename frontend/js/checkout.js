import {
    apiRequest,
    escapeHTML,
    FALLBACK_POSTER,
    getCurrentUser,
    initNavbarAuth,
    isLoggedIn,
    resolvePosterUrl,
    setAuthSession,
    showToast
} from "./api.js";

const FOOD_MENU = [
    { id: "popcorn", name: "Classic Popcorn", description: "Regular salted popcorn", price: 150, icon: "🍿" },
    { id: "cheese", name: "Cheese Popcorn", description: "Delicious cheesy popcorn", price: 200, icon: "🧀" },
    { id: "coke", name: "Coca-Cola", description: "Chilled soft drink", price: 100, icon: "🥤" },
    { id: "nachos", name: "Cheese Nachos", description: "Crispy nachos with dip", price: 180, icon: "🌮" },
    { id: "burger", name: "Veg Burger", description: "Fresh vegetable burger", price: 160, icon: "🍔" },
    { id: "combo", name: "Movie Combo", description: "Popcorn and two drinks", price: 300, icon: "🍟" }
];

async function initCheckout() {
    initNavbarAuth();

    let bookingDetails = null;
    try {
        bookingDetails = JSON.parse(localStorage.getItem("bookingDetails") || "null");
    } catch {
        bookingDetails = null;
    }

    if (
        !bookingDetails ||
        !bookingDetails.showId ||
        !Array.isArray(bookingDetails.seats) ||
        bookingDetails.seats.length === 0
    ) {
        showToast("Please select a movie, showtime, and seats first.", "error");
        window.location.href = "movies.html";
        return;
    }

    const foodCart = Object.fromEntries(FOOD_MENU.map((item) => [item.id, 0]));
    let availablePoints = Number(getCurrentUser()?.loyaltyPoints ?? localStorage.getItem("cineSmartPoints") ?? 0);
    if (!Number.isFinite(availablePoints) || availablePoints < 0) availablePoints = 0;

    const authBanner = document.getElementById("authBanner");
    const useRewardsCheckbox = document.getElementById("useRewards");
    const confirmButton = document.getElementById("confirmButton");
    const errorEl = document.getElementById("errorMessage");
    const backToSeatsLink = document.getElementById("backToSeatsLink");

    if (backToSeatsLink) {
        backToSeatsLink.href = `seat-selection.html?showId=${encodeURIComponent(bookingDetails.showId)}`;
    }

    function renderMovieDetails() {
        document.getElementById("movieName").textContent = bookingDetails.movie;
        document.getElementById("theatreName").textContent = `Theatre: ${bookingDetails.theatre || "Not selected"}`;
        document.getElementById("movieDate").textContent = `Date: ${bookingDetails.date || "Not selected"}`;
        document.getElementById("movieTime").textContent = `Showtime: ${bookingDetails.showtime || "Not selected"}`;
        document.getElementById("movieSeats").textContent = `Seats: ${bookingDetails.seats.join(", ")}`;

        const posterEl = document.getElementById("moviePoster");
        posterEl.src = resolvePosterUrl(bookingDetails.moviePoster || bookingDetails.poster);
        posterEl.onerror = () => {
            posterEl.src = FALLBACK_POSTER;
        };
    }

    function getTicketTotal() {
        const supplied = Number(bookingDetails.seatTotal);
        if (Number.isFinite(supplied) && supplied > 0) return supplied;
        const unit = Number(bookingDetails.ticketPrice || 200);
        return unit * bookingDetails.seats.length;
    }

    function calculateFoodTotal() {
        return FOOD_MENU.reduce((sum, item) => sum + item.price * foodCart[item.id], 0);
    }

    function calculateBill() {
        const ticketTotal = getTicketTotal();
        const foodTotal = calculateFoodTotal();
        const convenienceFee = Math.round(ticketTotal * 0.05);
        const tax = Math.round(convenienceFee * 0.18);

        let pointsUsed = 0;
        let rewardDiscount = 0;
        if (useRewardsCheckbox.checked && isLoggedIn()) {
            const totalBeforeDiscount = ticketTotal + foodTotal + convenienceFee + tax;
            const maxAffordablePts = Math.floor(totalBeforeDiscount / 20) * 100;
            const availableHundreds = Math.floor(availablePoints / 100) * 100;
            pointsUsed = Math.min(availableHundreds, maxAffordablePts);
            rewardDiscount = (pointsUsed / 100) * 20;
        }

        const grandTotal = Math.max(0, ticketTotal + foodTotal + convenienceFee + tax - rewardDiscount);

        document.getElementById("ticketAmount").textContent = `₹${ticketTotal}`;
        document.getElementById("foodAmount").textContent = `₹${foodTotal}`;
        document.getElementById("convenienceFee").textContent = `₹${convenienceFee}`;
        document.getElementById("taxAmount").textContent = `₹${tax}`;
        document.getElementById("rewardDiscount").textContent = `- ₹${rewardDiscount}`;
        document.getElementById("grandTotal").textContent = `₹${grandTotal}`;
        document.getElementById("rewardMessage").textContent =
            pointsUsed > 0
                ? `${pointsUsed} points will be redeemed. You save ₹${rewardDiscount}.`
                : availablePoints >= 100
                    ? "Check the box above to redeem your reward points."
                    : "Earn 100+ points from your bookings to redeem ₹20 discounts.";

        return { ticketTotal, foodTotal, convenienceFee, tax, rewardDiscount, pointsUsed, grandTotal };
    }

    function renderFoodMenu() {
        const grid = document.getElementById("foodGrid");
        grid.innerHTML = "";
        FOOD_MENU.forEach((item) => {
            const card = document.createElement("div");
            card.className = "food-card";
            card.innerHTML = `
                <div>
                    <div class="food-icon">${item.icon}</div>
                    <h3>${escapeHTML(item.name)}</h3>
                    <p class="food-description">${escapeHTML(item.description)}</p>
                    <p class="food-price">₹${item.price}</p>
                </div>
                <div class="quantity-control">
                    <button type="button" class="qty-minus" aria-label="Remove ${escapeHTML(item.name)}">−</button>
                    <span id="qty-${item.id}">${foodCart[item.id]}</span>
                    <button type="button" class="qty-plus" aria-label="Add ${escapeHTML(item.name)}">+</button>
                </div>
            `;

            card.querySelector(".qty-minus").addEventListener("click", () => {
                foodCart[item.id] = Math.max(0, foodCart[item.id] - 1);
                document.getElementById(`qty-${item.id}`).textContent = String(foodCart[item.id]);
                calculateBill();
            });

            card.querySelector(".qty-plus").addEventListener("click", () => {
                foodCart[item.id] += 1;
                document.getElementById(`qty-${item.id}`).textContent = String(foodCart[item.id]);
                calculateBill();
            });

            grid.appendChild(card);
        });
    }

    if (isLoggedIn()) {
        if (authBanner) authBanner.style.display = "none";
        try {
            const profile = await apiRequest("/users/me");
            availablePoints = Number(profile.loyaltyPoints ?? 0);
            setAuthSession(null, profile);
        } catch {
            // Keep cached points if offline check fails temporarily
        }
    } else {
        if (authBanner) authBanner.style.display = "flex";
        useRewardsCheckbox.disabled = true;
    }

    document.getElementById("availablePoints").textContent = `${availablePoints} Points`;
    useRewardsCheckbox.addEventListener("change", calculateBill);

    renderMovieDetails();
    renderFoodMenu();
    calculateBill();

    confirmButton.addEventListener("click", async () => {
        errorEl.style.display = "none";

        if (!isLoggedIn()) {
            showToast("Please sign in to confirm your booking.", "error");
            window.location.href = "login.html?redirect=checkout.html";
            return;
        }

        const paymentRadio = document.querySelector('input[name="payment"]:checked');
        const paymentMethod = paymentRadio ? paymentRadio.value : "UPI";

        const foodItems = FOOD_MENU
            .filter((item) => foodCart[item.id] > 0)
            .map((item) => ({ id: item.id, quantity: foodCart[item.id] }));

        confirmButton.disabled = true;
        confirmButton.textContent = "Confirming Booking...";

        try {
            const createdBooking = await apiRequest("/bookings", "POST", {
                showId: Number(bookingDetails.showId),
                seatNumbers: bookingDetails.seats,
                foodItems,
                useRewards: Boolean(useRewardsCheckbox.checked),
                paymentMethod
            });

            const currentUser = getCurrentUser();
            if (currentUser && createdBooking.updatedUserPoints !== undefined) {
                currentUser.loyaltyPoints = createdBooking.updatedUserPoints;
                setAuthSession(null, currentUser);
            }

            localStorage.setItem("currentBooking", JSON.stringify(createdBooking));
            localStorage.removeItem("previewSeats");
            window.location.href = `booking-success.html?bookingId=${encodeURIComponent(createdBooking.bookingCode)}`;
        } catch (err) {
            errorEl.textContent = err.message || "Unable to complete booking.";
            errorEl.style.display = "block";
            showToast(err.message || "Booking failed.", "error");
            confirmButton.disabled = false;
            confirmButton.textContent = "Confirm Demo Booking →";
        }
    });
}

initCheckout();
