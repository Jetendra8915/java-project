-- Sample seed data reference for MySQL
-- Note: The Spring Boot DataInitializer automatically seeds users (with BCrypt hashes),
-- movies, theatres, shows, and initial seats on first startup.

USE cinesmart_db;

INSERT INTO theatres (name, location, facilities, base_price) VALUES
('PVR Orion Mall', 'Rajajinagar, Bengaluru', 'IMAX • Dolby Atmos', 250),
('INOX Garuda Mall', 'Magrath Road, Bengaluru', 'Premium Screens', 220),
('PVR Vega City', 'Bannerghatta Road, Bengaluru', 'Dolby Atmos', 200),
('Cinepolis Royal Meenakshi', 'Bannerghatta Road, Bengaluru', 'Regular Screens', 180)
ON DUPLICATE KEY UPDATE location = VALUES(location);

INSERT INTO movies (title, genre, language, duration, rating, description, poster_url, format_badge, trending) VALUES
('Oppenheimer', 'Drama • Thriller', 'English', '3h 00m', 8.3, 'The story of J. Robert Oppenheimer and his role in the development of the atomic bomb.', 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg', 'IMAX Available', TRUE),
('Dune: Part Two', 'Sci-Fi • Action', 'English', '2h 46m', 8.5, 'Paul Atreides joins Chani and the Fremen while seeking revenge against those who destroyed his family.', 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg', 'Premium Format', TRUE),
('The Shawshank Redemption', 'Drama • Crime', 'English', '2h 22m', 9.3, 'Two imprisoned men form a lasting friendship and discover hope in the most difficult circumstances.', 'https://image.tmdb.org/t/p/w500/q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg', 'Classic', TRUE),
('Interstellar', 'Sci-Fi • Drama', 'English', '2h 49m', 8.7, 'A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.', 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg', 'IMAX Available', TRUE),
('Jawan', 'Action • Thriller', 'Hindi', '2h 49m', 7.0, 'A man takes on a mission to correct society''s wrongs while facing a powerful adversary.', 'https://image.tmdb.org/t/p/w500/jFt1gS4BGHlK8xt76Y81Alp4dbt.jpg', 'Dolby Atmos', FALSE),
('Kantara', 'Action • Drama', 'Kannada', '2h 30m', 8.2, 'A village''s traditions and beliefs collide with the forces of power and the mysteries of the forest.', '/assets/posters/kantara-poster.svg', 'Regional Hit', FALSE),
('Avengers: Endgame', 'Action • Sci-Fi', 'English', '3h 01m', 8.4, 'The Avengers assemble for one final mission to reverse the destruction caused by Thanos.', 'https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg', 'IMAX 3D', FALSE),
('The Batman', 'Action • Thriller', 'English', '2h 56m', 7.8, 'Batman investigates a series of crimes that reveal corruption and secrets across Gotham City.', 'https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg', '4DX Available', FALSE);
