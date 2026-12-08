package com.movieticket.booking.service;

import com.movieticket.booking.dto.MovieRequest;
import com.movieticket.booking.exception.ResourceNotFoundException;
import com.movieticket.booking.model.Movie;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.repository.BookingRepository;
import com.movieticket.booking.repository.MovieRepository;
import com.movieticket.booking.repository.SeatRepository;
import com.movieticket.booking.repository.ShowRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
public class MovieService {

    private static final String DEFAULT_POSTER = "/assets/posters/fallback-poster.svg";

    private final MovieRepository movieRepository;
    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final BookingRepository bookingRepository;

    public MovieService(
        MovieRepository movieRepository,
        ShowRepository showRepository,
        SeatRepository seatRepository,
        BookingRepository bookingRepository
    ) {
        this.movieRepository = movieRepository;
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<Movie> getAllMovies(String search, String genre, String language, String sort, Boolean trending) {
        List<Movie> movies = Boolean.TRUE.equals(trending)
            ? movieRepository.findByTrendingTrue()
            : movieRepository.findAll();

        String searchLower = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        String genreLower = genre != null ? genre.trim().toLowerCase(Locale.ROOT) : "";
        String langLower = language != null ? language.trim().toLowerCase(Locale.ROOT) : "";

        List<Movie> filtered = movies.stream()
            .filter(movie -> {
                boolean matchesSearch = searchLower.isEmpty()
                    || movie.getTitle().toLowerCase(Locale.ROOT).contains(searchLower)
                    || movie.getGenre().toLowerCase(Locale.ROOT).contains(searchLower);
                boolean matchesGenre = genreLower.isEmpty()
                    || "all".equals(genreLower)
                    || movie.getGenre().toLowerCase(Locale.ROOT).contains(genreLower);
                boolean matchesLanguage = langLower.isEmpty()
                    || "all".equals(langLower)
                    || movie.getLanguage().equalsIgnoreCase(langLower);
                return matchesSearch && matchesGenre && matchesLanguage;
            })
            .toList();

        if ("rating".equalsIgnoreCase(sort)) {
            return filtered.stream()
                .sorted(Comparator.comparing(Movie::getRating).reversed())
                .toList();
        }
        if ("az".equalsIgnoreCase(sort)) {
            return filtered.stream()
                .sorted(Comparator.comparing(Movie::getTitle, String.CASE_INSENSITIVE_ORDER))
                .toList();
        }
        return filtered.stream()
            .sorted(Comparator.comparing(Movie::getId))
            .toList();
    }

    public Movie getMovieById(Long id) {
        return movieRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Movie not found with id: " + id));
    }

    @Transactional
    public Movie createMovie(MovieRequest request) {
        validateMovieRequest(request);
        Movie movie = new Movie(
            request.getTitle().trim(),
            request.getGenre().trim(),
            request.getLanguage().trim(),
            request.getDuration().trim(),
            request.getRating(),
            isBlank(request.getDescription())
                ? "Experience " + request.getTitle().trim() + " on the big screen with CineSmart."
                : request.getDescription().trim(),
            isBlank(request.getPosterUrl()) ? DEFAULT_POSTER : request.getPosterUrl().trim(),
            isBlank(request.getFormatBadge()) ? "Now Showing" : request.getFormatBadge().trim(),
            Boolean.TRUE.equals(request.getTrending())
        );
        return movieRepository.save(movie);
    }

    @Transactional
    public Movie updateMovie(Long id, MovieRequest request) {
        validateMovieRequest(request);
        Movie existing = getMovieById(id);
        existing.setTitle(request.getTitle().trim());
        existing.setGenre(request.getGenre().trim());
        existing.setLanguage(request.getLanguage().trim());
        existing.setDuration(request.getDuration().trim());
        existing.setRating(request.getRating());
        if (!isBlank(request.getDescription())) {
            existing.setDescription(request.getDescription().trim());
        }
        if (!isBlank(request.getPosterUrl())) {
            existing.setPosterUrl(request.getPosterUrl().trim());
        }
        if (!isBlank(request.getFormatBadge())) {
            existing.setFormatBadge(request.getFormatBadge().trim());
        }
        if (request.getTrending() != null) {
            existing.setTrending(request.getTrending());
        }
        return movieRepository.save(existing);
    }

    @Transactional
    public void deleteMovie(Long id) {
        Movie existing = getMovieById(id);
        if (bookingRepository.existsByShowMovieId(id)) {
            throw new IllegalStateException("Cannot delete movie that already has customer bookings.");
        }
        List<Show> shows = showRepository.findByMovieIdOrderByShowDateAscShowTimeAsc(id);
        for (Show show : shows) {
            seatRepository.deleteByShowId(show.getId());
        }
        showRepository.deleteByMovieId(id);
        movieRepository.delete(existing);
    }

    private void validateMovieRequest(MovieRequest request) {
        if (request == null || isBlank(request.getTitle()) || isBlank(request.getGenre())
            || isBlank(request.getLanguage()) || isBlank(request.getDuration()) || request.getRating() == null) {
            throw new IllegalArgumentException("Title, genre, language, duration, and rating are required.");
        }
        if (request.getRating() < 0.0 || request.getRating() > 10.0) {
            throw new IllegalArgumentException("Rating must be between 0.0 and 10.0.");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
