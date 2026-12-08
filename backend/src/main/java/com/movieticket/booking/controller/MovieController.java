package com.movieticket.booking.controller;

import com.movieticket.booking.model.Movie;
import com.movieticket.booking.service.MovieService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/movies")
public class MovieController {

    private final MovieService movieService;

    public MovieController(MovieService movieService) {
        this.movieService = movieService;
    }

    @GetMapping
    public ResponseEntity<List<Movie>> listMovies(
        @RequestParam(name = "search", required = false) String search,
        @RequestParam(name = "genre", required = false) String genre,
        @RequestParam(name = "language", required = false) String language,
        @RequestParam(name = "sort", required = false, defaultValue = "default") String sort,
        @RequestParam(name = "trending", required = false) Boolean trending
    ) {
        List<Movie> results = movieService.getAllMovies(search, genre, language, sort, trending);
        return ResponseEntity.ok(results);
    }

    @GetMapping("/{movieId}")
    public ResponseEntity<Movie> getMovie(@PathVariable("movieId") Long movieId) {
        return ResponseEntity.ok(movieService.getMovieById(movieId));
    }
}
