package com.movieticket.booking.controller;

import com.movieticket.booking.model.Seat;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.model.Theatre;
import com.movieticket.booking.service.ShowService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/shows")
public class ShowController {

    private final ShowService showService;

    public ShowController(ShowService showService) {
        this.showService = showService;
    }

    @GetMapping
    public ResponseEntity<List<Show>> listShows(
        @RequestParam(name = "movieId", required = false) Long movieId,
        @RequestParam(name = "theatreId", required = false) Long theatreId,
        @RequestParam(name = "date", required = false) String date
    ) {
        return ResponseEntity.ok(showService.getAllShows(movieId, theatreId, date));
    }

    @GetMapping("/theatres")
    public ResponseEntity<List<Theatre>> listTheatres() {
        return ResponseEntity.ok(showService.getAllTheatres());
    }

    @GetMapping("/movie/{movieId}")
    public ResponseEntity<List<Show>> listShowsByMovie(
        @PathVariable("movieId") Long movieId,
        @RequestParam(name = "date", required = false) String date
    ) {
        return ResponseEntity.ok(showService.getShowsByMovie(movieId, date));
    }

    @GetMapping("/{showId}")
    public ResponseEntity<Show> fetchShow(@PathVariable("showId") Long showId) {
        return ResponseEntity.ok(showService.getShowById(showId));
    }

    @GetMapping("/{showId}/seats")
    public ResponseEntity<List<Seat>> fetchSeats(@PathVariable("showId") Long showId) {
        return ResponseEntity.ok(showService.getSeatsForShow(showId));
    }

    @GetMapping("/{showId}/recommend")
    public ResponseEntity<Map<String, Object>> suggestSeats(
        @PathVariable("showId") Long showId,
        @RequestParam(name = "count", defaultValue = "2") int count
    ) {
        List<String> recommended = showService.recommendSeats(showId, count);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("showId", showId);
        payload.put("recommendedSeats", recommended);
        return ResponseEntity.ok(payload);
    }
}
