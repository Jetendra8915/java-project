package com.movieticket.booking.controller;

import com.movieticket.booking.dto.BookingRequest;
import com.movieticket.booking.dto.BookingResponse;
import com.movieticket.booking.service.BookingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
        Authentication authentication,
        @RequestBody BookingRequest request
    ) {
        BookingResponse created = bookingService.createBooking(authentication.getName(), request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @GetMapping("/my")
    public ResponseEntity<List<BookingResponse>> getMyBookings(Authentication authentication) {
        return ResponseEntity.ok(bookingService.getUserBookings(authentication.getName()));
    }

    @GetMapping("/{idOrCode}")
    public ResponseEntity<BookingResponse> getBooking(
        Authentication authentication,
        @PathVariable("idOrCode") String idOrCode
    ) {
        boolean isAdmin = hasAdminAuthority(authentication);
        return ResponseEntity.ok(bookingService.getBookingByIdOrCode(idOrCode, authentication.getName(), isAdmin));
    }

    @PutMapping("/{idOrCode}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(
        Authentication authentication,
        @PathVariable("idOrCode") String idOrCode
    ) {
        boolean isAdmin = hasAdminAuthority(authentication);
        return ResponseEntity.ok(bookingService.cancelBooking(idOrCode, authentication.getName(), isAdmin));
    }

    private boolean hasAdminAuthority(Authentication authentication) {
        return authentication.getAuthorities().stream()
            .anyMatch(auth -> "ROLE_ADMIN".equals(auth.getAuthority()));
    }
}
