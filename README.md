# CineSmart — Movie Ticket Booking System

Full-stack movie ticket booking application featuring a **100% Java (Spring Boot 3 + Spring Security + JPA)** backend and a **Vite** multi-page frontend with 3D auditorium seat previews, smart seat recommendations, snack pre-ordering, loyalty rewards, and an admin management portal.

## Prerequisites
- **Java 21+** (`java -version`)
- **Node.js 18+ & npm** (`node -v`, `npm -v`)
- *No separate Maven or database installation required*: the backend includes a Maven Wrapper (`mvnw.cmd` / `mvnw`) and uses a file-persisted H2 database in MySQL compatibility mode by default (with optional MySQL 8+ support).

## Quick Start

### 1. Start the Java Spring Boot Backend (Port 8080)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
- API runs at `http://localhost:8080/api`
- H2 Web Console: `http://localhost:8080/h2-console` (JDBC URL: `jdbc:h2:file:./data/cinesmartdb;MODE=MySQL;DATABASE_TO_LOWER=TRUE`, User: `sa`, empty password)

### 2. Start the Vite Frontend (Port 5173)
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser. Vite proxies all `/api/*` requests directly to `http://localhost:8080`.

## Demo Credentials
| Role | Email | Password | Starting Loyalty Points |
| :--- | :--- | :--- | :--- |
| **Customer** | `aarav@cinesmart.com` | `user123` | 220 pts |
| **Admin** | `admin@cinesmart.com` | `admin123` | 500 pts |

## Switching to MySQL 8+
1. Run `database/schema.sql` on your MySQL server (or let Hibernate create tables automatically).
2. Update credentials in `backend/src/main/resources/application-mysql.properties` if needed.
3. Start with the `mysql` profile:
```powershell
cd backend
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=mysql"
```

## Running Tests & Production Build
- **Backend JUnit 5 + MockMvc tests**:
  ```powershell
  cd backend
  .\mvnw.cmd test
  ```
- **Frontend Vite production build**:
  ```powershell
  cd frontend
  npm run build
  ```
