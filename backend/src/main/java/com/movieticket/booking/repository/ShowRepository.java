package com.movieticket.booking.repository;

import com.movieticket.booking.model.Show;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface ShowRepository extends JpaRepository<Show, Long> {
    List<Show> findByMovieIdOrderByShowDateAscShowTimeAsc(Long movieId);
    List<Show> findByMovieIdAndShowDateOrderByShowTimeAsc(Long movieId, LocalDate showDate);
    List<Show> findByTheatreId(Long theatreId);
    List<Show> findAllByOrderByShowDateAscShowTimeAsc();
    void deleteByMovieId(Long movieId);
}
