package com.movieticket.booking.config;

import com.movieticket.booking.enums.Role;
import com.movieticket.booking.enums.SeatStatus;
import com.movieticket.booking.model.Movie;
import com.movieticket.booking.model.Seat;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.model.Theatre;
import com.movieticket.booking.model.User;
import com.movieticket.booking.repository.MovieRepository;
import com.movieticket.booking.repository.SeatRepository;
import com.movieticket.booking.repository.ShowRepository;
import com.movieticket.booking.repository.TheatreRepository;
import com.movieticket.booking.repository.UserRepository;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Component
public class DataInitializer implements SmartInitializingSingleton {

    private static final List<String> SHOWTIMES = List.of(
        "10:00 AM", "12:30 PM", "03:30 PM", "06:30 PM", "09:30 PM"
    );
    private static final List<String> ROWS = List.of("A", "B", "C", "D", "E", "F");
    private static final Set<String> SAMPLE_OCCUPIED = Set.of(
        "A3", "A4", "B6", "B7", "C2", "C8", "D5", "E3", "E4", "F7"
    );

    private final UserRepository userRepository;
    private final MovieRepository movieRepository;
    private final TheatreRepository theatreRepository;
    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    public DataInitializer(
        UserRepository userRepository,
        MovieRepository movieRepository,
        TheatreRepository theatreRepository,
        ShowRepository showRepository,
        SeatRepository seatRepository,
        PasswordEncoder passwordEncoder,
        PlatformTransactionManager transactionManager
    ) {
        this.userRepository = userRepository;
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Override
    public void afterSingletonsInstantiated() {
        transactionTemplate.executeWithoutResult(status -> {
            seedUsers();
            List<Movie> movies = seedMovies();
            List<Theatre> theatres = seedTheatres();
            seedShows(movies, theatres);
        });
    }

    private void seedUsers() {
        if (!userRepository.existsByEmail("admin@cinesmart.com")) {
            userRepository.save(new User(
                "CineSmart Admin",
                "admin@cinesmart.com",
                "+91 90000 00001",
                passwordEncoder.encode("admin123"),
                Role.ADMIN,
                500
            ));
        }

        if (!userRepository.existsByEmail("aarav@cinesmart.com")) {
            userRepository.save(new User(
                "Aarav Sharma",
                "aarav@cinesmart.com",
                "+91 98765 43210",
                passwordEncoder.encode("user123"),
                Role.USER,
                220
            ));
        }
    }

    private List<Movie> seedMovies() {
        if (movieRepository.count() > 0) {
            return movieRepository.findAll();
        }

        List<Movie> catalog = List.of(
            new Movie(
                "Oppenheimer",
                "Drama • Thriller",
                "English",
                "3h 00m",
                8.3,
                "The story of J. Robert Oppenheimer and his role in the development of the atomic bomb.",
                "https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
                "IMAX Available",
                true
            ),
            new Movie(
                "Dune: Part Two",
                "Sci-Fi • Action",
                "English",
                "2h 46m",
                8.5,
                "Paul Atreides joins Chani and the Fremen while seeking revenge against those who destroyed his family.",
                "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
                "Premium Format",
                true
            ),
            new Movie(
                "The Shawshank Redemption",
                "Drama • Crime",
                "English",
                "2h 22m",
                9.3,
                "Two imprisoned men form a lasting friendship and discover hope in the most difficult circumstances.",
                "https://image.tmdb.org/t/p/w500/q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg",
                "Classic",
                true
            ),
            new Movie(
                "Interstellar",
                "Sci-Fi • Drama",
                "English",
                "2h 49m",
                8.7,
                "A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.",
                "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
                "IMAX Available",
                true
            ),
            new Movie(
                "Jawan",
                "Action • Thriller",
                "Hindi",
                "2h 49m",
                7.0,
                "A man takes on a mission to correct society's wrongs while facing a powerful adversary.",
                "https://image.tmdb.org/t/p/w500/jFt1gS4BGHlK8xt76Y81Alp4dbt.jpg",
                "Dolby Atmos",
                false
            ),
            new Movie(
                "Kantara",
                "Action • Drama",
                "Kannada",
                "2h 30m",
                8.2,
                "A village's traditions and beliefs collide with the forces of power and the mysteries of the forest.",
                "/assets/posters/kantara-poster.svg",
                "Regional Hit",
                false
            ),
            new Movie(
                "Avengers: Endgame",
                "Action • Sci-Fi",
                "English",
                "3h 01m",
                8.4,
                "The Avengers assemble for one final mission to reverse the destruction caused by Thanos.",
                "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
                "IMAX 3D",
                false
            ),
            new Movie(
                "The Batman",
                "Action • Thriller",
                "English",
                "2h 56m",
                7.8,
                "Batman investigates a series of crimes that reveal corruption and secrets across Gotham City.",
                "https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg",
                "4DX Available",
                false
            )
        );

        return movieRepository.saveAll(catalog);
    }

    private List<Theatre> seedTheatres() {
        if (theatreRepository.count() > 0) {
            return theatreRepository.findAll();
        }

        List<Theatre> theatres = List.of(
            new Theatre("PVR Orion Mall", "Rajajinagar, Bengaluru", "IMAX • Dolby Atmos", 250),
            new Theatre("INOX Garuda Mall", "Magrath Road, Bengaluru", "Premium Screens", 220),
            new Theatre("PVR Vega City", "Bannerghatta Road, Bengaluru", "Dolby Atmos", 200),
            new Theatre("Cinepolis Royal Meenakshi", "Bannerghatta Road, Bengaluru", "Regular Screens", 180)
        );

        return theatreRepository.saveAll(theatres);
    }

    private void seedShows(List<Movie> movies, List<Theatre> theatres) {
        if (showRepository.count() > 0) {
            return;
        }

        LocalDate today = LocalDate.now();
        List<Show> showsToSave = new ArrayList<>();

        for (int dayOffset = 0; dayOffset < 3; dayOffset++) {
            LocalDate date = today.plusDays(dayOffset);
            for (Movie movie : movies) {
                for (int tIdx = 0; tIdx < theatres.size(); tIdx++) {
                    Theatre theatre = theatres.get(tIdx);
                    String screenName = "Audi " + (tIdx + 1);
                    for (String showtime : SHOWTIMES) {
                        int regularPrice = theatre.getBasePrice();
                        int premiumPrice = regularPrice + 100;
                        showsToSave.add(new Show(
                            movie,
                            theatre,
                            date,
                            showtime,
                            regularPrice,
                            premiumPrice,
                            screenName
                        ));
                    }
                }
            }
        }

        List<Show> savedShows = showRepository.saveAll(showsToSave);

        if (!savedShows.isEmpty()) {
            Show firstShow = savedShows.get(0);
            List<Seat> initialSeats = new ArrayList<>(60);
            for (String row : ROWS) {
                boolean isPremium = "E".equals(row) || "F".equals(row);
                String seatType = isPremium ? "PREMIUM" : "REGULAR";
                int price = isPremium ? firstShow.getPremiumPrice() : firstShow.getRegularPrice();
                for (int col = 1; col <= 10; col++) {
                    String seatNumber = row + col;
                    SeatStatus status = SAMPLE_OCCUPIED.contains(seatNumber)
                        ? SeatStatus.BOOKED
                        : SeatStatus.AVAILABLE;
                    initialSeats.add(new Seat(firstShow, seatNumber, row, col, seatType, price, status));
                }
            }
            seatRepository.saveAll(initialSeats);
        }
    }
}
