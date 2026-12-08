# CineSmart Movie Ticket Booking System — Project Overview

CineSmart is a full-stack movie ticket booking platform built with a **100% Java Spring Boot** REST backend and a **Vite** multi-page frontend.

## Architecture

```mermaid
flowchart LR
    Browser["Vite MPA Frontend (HTML5 / CSS3 / ES Modules / Three.js)"] -->|"REST API + JWT (/api/* proxy)"| Backend["Java 21 + Spring Boot 3.1.5"]
    Backend -->|"Spring Security (HS256 JWT + BCrypt)"| Services["Service Layer (Auth, Movie, Show, Booking, User)"]
    Services -->|"Spring Data JPA + Optimistic Locking"| DB[("H2 File DB / MySQL 8+")]
```

## Core Features
- **Movie Discovery & Filtering**: Search by title/genre, filter by genre and language, sort by rating or alphabetically.
- **Interactive Auditorium & 3D Seat Preview**: Real-time seat availability (`A1`–`F10` across Regular and Premium rows), Smart Seat Recommendation scoring adjacent central seats, and a Three.js 3D auditorium view (`theatre-3d.html`).
- **Food Pre-Ordering & Loyalty Rewards**: Add snacks at checkout with authoritative server-side pricing, earn loyalty points on every confirmed booking, and redeem 100-point blocks for ₹20 discounts.
- **E-Tickets & Booking Management**: Printable E-Tickets, booking history, and transactional ticket cancellation that releases seats back to `AVAILABLE` and adjusts loyalty points.
- **Role-Based Admin Portal**: Protected admin console (`ROLE_ADMIN`) for KPI analytics, movie CRUD, show scheduling, and customer reservation oversight.
