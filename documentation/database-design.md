# CineSmart Database Design

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    MOVIES ||--o{ SHOWS : scheduled_for
    THEATRES ||--o{ SHOWS : hosts
    SHOWS ||--o{ SEATS : contains
    SHOWS ||--o{ BOOKINGS : receives
    BOOKINGS ||--o{ BOOKING_SEATS : reserves
    SEATS ||--o{ BOOKING_SEATS : linked_in

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar phone
        varchar password
        varchar role
        int loyalty_points
        datetime created_at
    }

    MOVIES {
        bigint id PK
        varchar title
        varchar genre
        varchar language
        varchar duration
        double rating
        varchar poster_url
        boolean trending
    }

    THEATRES {
        bigint id PK
        varchar name UK
        varchar location
        varchar facilities
        int base_price
    }

    SHOWS {
        bigint id PK
        bigint movie_id FK
        bigint theatre_id FK
        date show_date
        varchar show_time
        int regular_price
        int premium_price
        varchar screen_name
    }

    SEATS {
        bigint id PK
        bigint show_id FK
        varchar seat_number
        varchar row_label
        int seat_col
        varchar seat_type
        int price
        varchar status
        bigint version
    }

    BOOKINGS {
        bigint id PK
        varchar booking_code UK
        bigint user_id FK
        bigint show_id FK
        varchar food_items_json
        int ticket_total
        int food_total
        int convenience_fee
        int tax_amount
        int reward_discount
        int total_amount
        varchar booking_status
    }

    BOOKING_SEATS {
        bigint id PK
        bigint booking_id FK
        bigint seat_id FK
        varchar seat_number
        int seat_price
    }
```

## Concurrency & Integrity
- **Unique Seat Constraint**: `(show_id, seat_number)` enforces one seat entity per coordinate per show.
- **Optimistic Locking**: `seats.version` (`@Version`) prevents double-booking under concurrent checkout transactions (`409 Conflict` returned via `GlobalExceptionHandler`).
- **Lazy Seat Initialization**: Each show initializes 60 seats (`A1`–`D10` Regular, `E1`–`F10` Premium) on first access or scheduling, keeping startup fast.
