package com.movieticket.booking.repository;

import com.movieticket.booking.model.Seat;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SeatRepository extends JpaRepository<Seat, Long> {
    List<Seat> findByShowIdOrderByRowLabelAscSeatColAsc(Long showId);
    List<Seat> findByShowIdAndSeatNumberIn(Long showId, Collection<String> seatNumbers);
    long countByShowId(Long showId);
    void deleteByShowId(Long showId);
}
