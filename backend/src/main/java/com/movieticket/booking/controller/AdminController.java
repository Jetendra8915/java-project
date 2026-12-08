package com.movieticket.booking.controller;

import com.movieticket.booking.dto.BookingResponse;
import com.movieticket.booking.dto.MovieRequest;
import com.movieticket.booking.dto.ShowRequest;
import com.movieticket.booking.enums.BookingStatus;
import com.movieticket.booking.model.Booking;
import com.movieticket.booking.model.Movie;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.repository.BookingRepository;
import com.movieticket.booking.repository.MovieRepository;
import com.movieticket.booking.repository.ShowRepository;
import com.movieticket.booking.repository.TheatreRepository;
import com.movieticket.booking.repository.UserRepository;
import com.movieticket.booking.service.BookingService;
import com.movieticket.booking.service.MovieService;
import com.movieticket.booking.service.ShowService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final MovieService movieService;
    private final ShowService showService;
    private final BookingService bookingService;
    private final BookingRepository bookingRepository;
    private final MovieRepository movieRepository;
    private final TheatreRepository theatreRepository;
    private final ShowRepository showRepository;
    private final UserRepository userRepository;

    public AdminController(
        MovieService movieService,
        ShowService showService,
        BookingService bookingService,
        BookingRepository bookingRepository,
        MovieRepository movieRepository,
        TheatreRepository theatreRepository,
        ShowRepository showRepository,
        UserRepository userRepository
    ) {
        this.movieService = movieService;
        this.showService = showService;
        this.bookingService = bookingService;
        this.bookingRepository = bookingRepository;
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.showRepository = showRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboardStats() {
        List<Booking> allBookings = bookingRepository.findAll();
        long confirmedCount = allBookings.stream()
            .filter(b -> b.getBookingStatus() == BookingStatus.CONFIRMED)
            .count();
        long cancelledCount = allBookings.stream()
            .filter(b -> b.getBookingStatus() == BookingStatus.CANCELLED)
            .count();
        long totalRevenue = allBookings.stream()
            .filter(b -> b.getBookingStatus() == BookingStatus.CONFIRMED)
            .mapToLong(Booking::getTotalAmount)
            .sum();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalBookings", allBookings.size());
        stats.put("confirmedBookings", confirmedCount);
        stats.put("cancelledBookings", cancelledCount);
        stats.put("totalRevenue", totalRevenue);
        stats.put("activeMovies", movieRepository.count());
        stats.put("partnerTheatres", theatreRepository.count());
        stats.put("scheduledShows", showRepository.count());
        stats.put("totalUsers", userRepository.count());
        return ResponseEntity.ok(stats);
    }

    @PostMapping("/movies")
    public ResponseEntity<Movie> addMovie(@RequestBody MovieRequest request) {
        return new ResponseEntity<>(movieService.createMovie(request), HttpStatus.CREATED);
    }

    @PutMapping("/movies/{movieId}")
    public ResponseEntity<Movie> editMovie(
        @PathVariable("movieId") Long movieId,
        @RequestBody MovieRequest request
    ) {
        return ResponseEntity.ok(movieService.updateMovie(movieId, request));
    }

    @DeleteMapping("/movies/{movieId}")
    public ResponseEntity<Map<String, String>> removeMovie(@PathVariable("movieId") Long movieId) {
        movieService.deleteMovie(movieId);
        return ResponseEntity.ok(Map.of("message", "Movie deleted successfully."));
    }

    @PostMapping("/shows")
    public ResponseEntity<Show> scheduleShow(@RequestBody ShowRequest request) {
        return new ResponseEntity<>(showService.createShow(request), HttpStatus.CREATED);
    }

    @DeleteMapping("/shows/{showId}")
    public ResponseEntity<Map<String, String>> removeShow(@PathVariable("showId") Long showId) {
        showService.deleteShow(showId);
        return ResponseEntity.ok(Map.of("message", "Show deleted successfully."));
    }

    @GetMapping("/bookings")
    public ResponseEntity<List<BookingResponse>> listAllBookings() {
        return ResponseEntity.ok(bookingService.getAllBookings());
    }

    @PutMapping("/bookings/{idOrCode}/cancel")
    public ResponseEntity<BookingResponse> adminCancelBooking(
        Authentication authentication,
        @PathVariable("idOrCode") String idOrCode
    ) {
        return ResponseEntity.ok(bookingService.cancelBooking(idOrCode, authentication.getName(), true));
    }
}
