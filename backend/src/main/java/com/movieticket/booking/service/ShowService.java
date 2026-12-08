package com.movieticket.booking.service;

import com.movieticket.booking.dto.ShowRequest;
import com.movieticket.booking.enums.SeatStatus;
import com.movieticket.booking.exception.ResourceNotFoundException;
import com.movieticket.booking.model.Movie;
import com.movieticket.booking.model.Seat;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.model.Theatre;
import com.movieticket.booking.repository.BookingRepository;
import com.movieticket.booking.repository.MovieRepository;
import com.movieticket.booking.repository.SeatRepository;
import com.movieticket.booking.repository.ShowRepository;
import com.movieticket.booking.repository.TheatreRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ShowService {

    private static final List<String> ROWS = List.of("A", "B", "C", "D", "E", "F");
    private static final int SEATS_PER_ROW = 10;

    private final ShowRepository showRepository;
    private final TheatreRepository theatreRepository;
    private final MovieRepository movieRepository;
    private final SeatRepository seatRepository;
    private final BookingRepository bookingRepository;
    private final ConcurrentHashMap<Long, Object> showSeatLocks = new ConcurrentHashMap<>();

    public ShowService(
        ShowRepository showRepository,
        TheatreRepository theatreRepository,
        MovieRepository movieRepository,
        SeatRepository seatRepository,
        BookingRepository bookingRepository
    ) {
        this.showRepository = showRepository;
        this.theatreRepository = theatreRepository;
        this.movieRepository = movieRepository;
        this.seatRepository = seatRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<Theatre> getAllTheatres() {
        return theatreRepository.findAll();
    }

    public List<Show> getAllShows(Long movieId, Long theatreId, String dateStr) {
        List<Show> shows = showRepository.findAllByOrderByShowDateAscShowTimeAsc();
        LocalDate filterDate = (dateStr != null && !dateStr.isBlank()) ? LocalDate.parse(dateStr.trim()) : null;

        return shows.stream()
            .filter(show -> movieId == null || show.getMovie().getId().equals(movieId))
            .filter(show -> theatreId == null || show.getTheatre().getId().equals(theatreId))
            .filter(show -> filterDate == null || show.getShowDate().equals(filterDate))
            .toList();
    }

    public List<Show> getShowsByMovie(Long movieId, String dateStr) {
        movieRepository.findById(movieId)
            .orElseThrow(() -> new ResourceNotFoundException("Movie not found with id: " + movieId));
        if (dateStr != null && !dateStr.isBlank()) {
            LocalDate date = LocalDate.parse(dateStr.trim());
            return showRepository.findByMovieIdAndShowDateOrderByShowTimeAsc(movieId, date);
        }
        return showRepository.findByMovieIdOrderByShowDateAscShowTimeAsc(movieId);
    }

    public Show getShowById(Long showId) {
        return showRepository.findById(showId)
            .orElseThrow(() -> new ResourceNotFoundException("Show not found with id: " + showId));
    }

    @Transactional
    public List<Seat> getSeatsForShow(Long showId) {
        Show show = getShowById(showId);
        ensureSeatsInitialized(show);
        return seatRepository.findByShowIdOrderByRowLabelAscSeatColAsc(showId);
    }

    @Transactional
    public void ensureSeatsInitialized(Show show) {
        Object lock = showSeatLocks.computeIfAbsent(show.getId(), k -> new Object());
        synchronized (lock) {
            if (seatRepository.countByShowId(show.getId()) > 0) {
                return;
            }
            List<Seat> seats = new ArrayList<>(ROWS.size() * SEATS_PER_ROW);
            for (String row : ROWS) {
                boolean isPremium = "E".equals(row) || "F".equals(row);
                String seatType = isPremium ? "PREMIUM" : "REGULAR";
                int price = isPremium ? show.getPremiumPrice() : show.getRegularPrice();
                for (int col = 1; col <= SEATS_PER_ROW; col++) {
                    seats.add(new Seat(show, row + col, row, col, seatType, price, SeatStatus.AVAILABLE));
                }
            }
            seatRepository.saveAll(seats);
        }
    }

    @Transactional
    public List<String> recommendSeats(Long showId, int count) {
        if (count < 1 || count > 6) {
            throw new IllegalArgumentException("Seat count must be between 1 and 6.");
        }
        List<Seat> seats = getSeatsForShow(showId);
        Map<String, Seat> byNumber = new HashMap<>();
        for (Seat seat : seats) {
            byNumber.put(seat.getSeatNumber(), seat);
        }

        record Candidate(List<String> seats, double score) {}
        List<Candidate> candidates = new ArrayList<>();

        for (int rowIndex = 0; rowIndex < ROWS.size(); rowIndex++) {
            String row = ROWS.get(rowIndex);
            for (int start = 1; start <= SEATS_PER_ROW - count + 1; start++) {
                List<String> group = new ArrayList<>(count);
                boolean allAvailable = true;
                for (int offset = 0; offset < count; offset++) {
                    String seatNumber = row + (start + offset);
                    Seat seat = byNumber.get(seatNumber);
                    if (seat == null || seat.getStatus() != SeatStatus.AVAILABLE) {
                        allAvailable = false;
                        break;
                    }
                    group.add(seatNumber);
                }
                if (allAvailable) {
                    double rowDistance = Math.abs(rowIndex - 2.5);
                    double groupCenter = start + (count - 1) / 2.0;
                    double centerDistance = Math.abs(groupCenter - 5.5);
                    double score = rowDistance * 10.0 + centerDistance;
                    candidates.add(new Candidate(group, score));
                }
            }
        }

        if (candidates.isEmpty()) {
            throw new IllegalStateException("No adjacent seats are available for this group size.");
        }

        candidates.sort(Comparator.comparingDouble(Candidate::score));
        return candidates.get(0).seats();
    }

    @Transactional
    public Show createShow(ShowRequest request) {
        if (request == null || request.getShowDate() == null || request.getShowTime() == null) {
            throw new IllegalArgumentException("Movie, theatre, date, and showtime are required.");
        }

        Movie movie = resolveMovie(request);
        Theatre theatre = resolveTheatre(request);
        LocalDate date = LocalDate.parse(request.getShowDate().trim());
        String formattedTime = formatShowTime(request.getShowTime().trim());

        int regularPrice = request.getRegularPrice() != null && request.getRegularPrice() > 0
            ? request.getRegularPrice()
            : theatre.getBasePrice();
        int premiumPrice = request.getPremiumPrice() != null && request.getPremiumPrice() > 0
            ? request.getPremiumPrice()
            : regularPrice + 100;
        String screenName = request.getScreenName() != null && !request.getScreenName().isBlank()
            ? request.getScreenName().trim()
            : "Audi 1";

        Show show = new Show(movie, theatre, date, formattedTime, regularPrice, premiumPrice, screenName);
        Show saved = showRepository.save(show);
        ensureSeatsInitialized(saved);
        return saved;
    }

    @Transactional
    public void deleteShow(Long showId) {
        Show show = getShowById(showId);
        if (bookingRepository.existsByShowId(showId)) {
            throw new IllegalStateException("Cannot delete a show that already has bookings.");
        }
        seatRepository.deleteByShowId(showId);
        showRepository.delete(show);
    }

    private Movie resolveMovie(ShowRequest request) {
        if (request.getMovieId() != null) {
            return movieRepository.findById(request.getMovieId())
                .orElseThrow(() -> new ResourceNotFoundException("Movie not found with id: " + request.getMovieId()));
        }
        if (request.getMovieTitle() != null && !request.getMovieTitle().isBlank()) {
            return movieRepository.findByTitleIgnoreCase(request.getMovieTitle().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Movie not found: " + request.getMovieTitle()));
        }
        throw new IllegalArgumentException("movieId or movieTitle is required.");
    }

    private Theatre resolveTheatre(ShowRequest request) {
        if (request.getTheatreId() != null) {
            return theatreRepository.findById(request.getTheatreId())
                .orElseThrow(() -> new ResourceNotFoundException("Theatre not found with id: " + request.getTheatreId()));
        }
        if (request.getTheatreName() != null && !request.getTheatreName().isBlank()) {
            return theatreRepository.findByName(request.getTheatreName().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Theatre not found: " + request.getTheatreName()));
        }
        throw new IllegalArgumentException("theatreId or theatreName is required.");
    }

    private String formatShowTime(String rawTime) {
        if (rawTime.toUpperCase(Locale.ROOT).contains("AM") || rawTime.toUpperCase(Locale.ROOT).contains("PM")) {
            return rawTime.toUpperCase(Locale.ROOT);
        }
        try {
            LocalTime parsed = LocalTime.parse(rawTime, DateTimeFormatter.ofPattern("H:mm"));
            return parsed.format(DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH)).toUpperCase(Locale.ENGLISH);
        } catch (Exception ignored) {
            return rawTime;
        }
    }
}
