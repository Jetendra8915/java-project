# CineSmart REST API Documentation

Base URL (via Vite proxy): `/api` (direct backend: `http://localhost:8080/api`)

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a customer account (starts with `120` loyalty points). Returns `{ token, user }`.
- `POST /api/auth/login` — Authenticate with `{ email, password }`. Returns `{ token, user }`.
- `GET /api/auth/health` — Public service health check.

## Movies (`/api/movies` — Public)
- `GET /api/movies` — List movies. Optional query params: `search`, `genre`, `language`, `sort` (`default` | `rating` | `az`), `trending` (`true` | `false`).
- `GET /api/movies/{movieId}` — Get single movie details.

## Shows & Seats (`/api/shows` — Public)
- `GET /api/shows` — Filter shows by optional `movieId`, `theatreId`, `date` (`YYYY-MM-DD`).
- `GET /api/shows/theatres` — List partner theatres.
- `GET /api/shows/movie/{movieId}` — List shows for a movie (optional `date`).
- `GET /api/shows/{showId}` — Get single show details.
- `GET /api/shows/{showId}/seats` — Get all 60 seats (`A1`–`F10`) with live `AVAILABLE` / `BOOKED` status.
- `GET /api/shows/{showId}/recommend?count=2` — Smart center-view adjacent seat recommendation (`1..6`).

## Bookings (`/api/bookings` — Authenticated `USER` / `ADMIN`)
- `POST /api/bookings` — Create booking with `{ showId, seatNumbers, foodItems: [{ id, quantity }], useRewards, paymentMethod }`. Server calculates authoritative pricing, fees, GST, reward redemption, and locks seats transactionally.
- `GET /api/bookings/my` — List authenticated user's bookings (newest first).
- `GET /api/bookings/{idOrCode}` — Fetch booking details by numeric ID or `bookingCode` (`CS...`).
- `PUT /api/bookings/{idOrCode}/cancel` — Cancel booking, restore seats to `AVAILABLE`, and revert/refund loyalty points.

## User Profile (`/api/users` — Authenticated)
- `GET /api/users/me` — Fetch current user profile & live loyalty points.
- `PUT /api/users/me` — Update `fullName`, `email`, `phone` (returns refreshed JWT if email changes).

## Admin Console (`/api/admin` — `ROLE_ADMIN` Only)
- `GET /api/admin/dashboard` — KPI summary (`totalBookings`, `totalRevenue`, `activeMovies`, `partnerTheatres`, `scheduledShows`).
- `POST /api/admin/movies` — Create a movie.
- `PUT /api/admin/movies/{movieId}` — Update an existing movie.
- `DELETE /api/admin/movies/{movieId}` — Delete a movie without existing bookings.
- `POST /api/admin/shows` — Schedule a new showtime and initialize 60 seats.
- `DELETE /api/admin/shows/{showId}` — Delete an unbooked show.
- `GET /api/admin/bookings` — List all customer bookings.
- `PUT /api/admin/bookings/{idOrCode}/cancel` — Cancel any customer booking.
