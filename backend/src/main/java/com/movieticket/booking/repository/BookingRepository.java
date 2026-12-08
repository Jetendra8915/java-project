package com.movieticket.booking.repository;

import com.movieticket.booking.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Booking> findAllByOrderByCreatedAtDesc();
    Optional<Booking> findByBookingCode(String bookingCode);
    boolean existsByShowId(Long showId);
    boolean existsByShowMovieId(Long movieId);
}
