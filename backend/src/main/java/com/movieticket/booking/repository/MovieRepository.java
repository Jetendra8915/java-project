package com.movieticket.booking.repository;

import com.movieticket.booking.model.Movie;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MovieRepository extends JpaRepository<Movie, Long> {
    List<Movie> findByTrendingTrue();
    Optional<Movie> findByTitleIgnoreCase(String title);
}
