-- CineSmart Movie Ticket Booking System - MySQL 8+ Schema
CREATE DATABASE IF NOT EXISTS cinesmart_db;
USE cinesmart_db;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(40),
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'USER',
    loyalty_points INT NOT NULL DEFAULT 120,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS movies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    genre VARCHAR(150) NOT NULL,
    language VARCHAR(60) NOT NULL,
    duration VARCHAR(40) NOT NULL,
    rating DOUBLE NOT NULL,
    description VARCHAR(2000),
    poster_url VARCHAR(1000),
    format_badge VARCHAR(80),
    trending BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS theatres (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    location VARCHAR(200) NOT NULL,
    facilities VARCHAR(200),
    base_price INT NOT NULL
);

CREATE TABLE IF NOT EXISTS shows (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    movie_id BIGINT NOT NULL,
    theatre_id BIGINT NOT NULL,
    show_date DATE NOT NULL,
    show_time VARCHAR(30) NOT NULL,
    regular_price INT NOT NULL,
    premium_price INT NOT NULL,
    screen_name VARCHAR(60) NOT NULL DEFAULT 'Audi 1',
    CONSTRAINT fk_show_movie FOREIGN KEY (movie_id) REFERENCES movies(id),
    CONSTRAINT fk_show_theatre FOREIGN KEY (theatre_id) REFERENCES theatres(id)
);

CREATE TABLE IF NOT EXISTS seats (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    show_id BIGINT NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    row_label VARCHAR(5) NOT NULL,
    seat_col INT NOT NULL,
    seat_type VARCHAR(20) NOT NULL,
    price INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    version BIGINT DEFAULT 0,
    CONSTRAINT uk_show_seat_number UNIQUE (show_id, seat_number),
    CONSTRAINT fk_seat_show FOREIGN KEY (show_id) REFERENCES shows(id)
);

CREATE TABLE IF NOT EXISTS bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(40) NOT NULL UNIQUE,
    user_id BIGINT NOT NULL,
    show_id BIGINT NOT NULL,
    food_items_json VARCHAR(4000),
    ticket_total INT NOT NULL,
    food_total INT NOT NULL,
    convenience_fee INT NOT NULL,
    tax_amount INT NOT NULL,
    reward_discount INT NOT NULL,
    points_used INT NOT NULL,
    points_earned INT NOT NULL,
    total_amount INT NOT NULL,
    payment_method VARCHAR(40) NOT NULL,
    payment_status VARCHAR(40) NOT NULL DEFAULT 'DEMO_CONFIRMED',
    booking_status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_booking_show FOREIGN KEY (show_id) REFERENCES shows(id)
);

CREATE TABLE IF NOT EXISTS booking_seats (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    seat_id BIGINT NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    seat_price INT NOT NULL,
    CONSTRAINT fk_bs_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_bs_seat FOREIGN KEY (seat_id) REFERENCES seats(id)
);
