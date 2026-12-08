package com.movieticket.booking.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.movieticket.booking.dto.BookingRequest;
import com.movieticket.booking.dto.BookingResponse;
import com.movieticket.booking.enums.BookingStatus;
import com.movieticket.booking.enums.SeatStatus;
import com.movieticket.booking.exception.ResourceNotFoundException;
import com.movieticket.booking.model.Booking;
import com.movieticket.booking.model.BookingSeat;
import com.movieticket.booking.model.Seat;
import com.movieticket.booking.model.Show;
import com.movieticket.booking.model.User;
import com.movieticket.booking.repository.BookingRepository;
import com.movieticket.booking.repository.SeatRepository;
import com.movieticket.booking.repository.ShowRepository;
import com.movieticket.booking.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class BookingService {

    private record MenuCatalogItem(String id, String name, int price) {}

    private static final Map<String, MenuCatalogItem> FOOD_CATALOG = Map.of(
        "popcorn", new MenuCatalogItem("popcorn", "Classic Popcorn", 150),
        "cheese", new MenuCatalogItem("cheese", "Cheese Popcorn", 200),
        "coke", new MenuCatalogItem("coke", "Coca-Cola", 100),
        "nachos", new MenuCatalogItem("nachos", "Cheese Nachos", 180),
        "burger", new MenuCatalogItem("burger", "Veg Burger", 160),
        "combo", new MenuCatalogItem("combo", "Movie Combo", 300)
    );

    private final BookingRepository bookingRepository;
    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final UserRepository userRepository;
    private final ShowService showService;
    private final ObjectMapper objectMapper;

    public BookingService(
        BookingRepository bookingRepository,
        ShowRepository showRepository,
        SeatRepository seatRepository,
        UserRepository userRepository,
        ShowService showService,
        ObjectMapper objectMapper
    ) {
        this.bookingRepository = bookingRepository;
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.userRepository = userRepository;
        this.showService = showService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public BookingResponse createBooking(String userEmail, BookingRequest request) {
        if (request == null || request.getShowId() == null) {
            throw new IllegalArgumentException("Show ID is required.");
        }
        if (request.getSeatNumbers() == null || request.getSeatNumbers().isEmpty()) {
            throw new IllegalArgumentException("Please select at least one seat.");
        }

        Set<String> uniqueSeatNumbers = new LinkedHashSet<>();
        for (String seatNum : request.getSeatNumbers()) {
            if (seatNum != null && !seatNum.isBlank()) {
                uniqueSeatNumbers.add(seatNum.trim().toUpperCase());
            }
        }
        if (uniqueSeatNumbers.isEmpty() || uniqueSeatNumbers.size() > 6) {
            throw new IllegalArgumentException("You can book between 1 and 6 seats per transaction.");
        }

        User user = userRepository.findByEmail(userEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User account not found."));

        Show show = showRepository.findById(request.getShowId())
            .orElseThrow(() -> new ResourceNotFoundException("Show not found with id: " + request.getShowId()));

        showService.ensureSeatsInitialized(show);

        List<Seat> selectedSeats = seatRepository.findByShowIdAndSeatNumberIn(show.getId(), uniqueSeatNumbers);
        if (selectedSeats.size() != uniqueSeatNumbers.size()) {
            throw new IllegalArgumentException("One or more selected seat numbers are invalid for this auditorium.");
        }

        for (Seat seat : selectedSeats) {
            if (seat.getStatus() != SeatStatus.AVAILABLE) {
                throw new IllegalStateException("Seat " + seat.getSeatNumber() + " is already booked.");
            }
        }

        int ticketTotal = 0;
        for (Seat seat : selectedSeats) {
            seat.setStatus(SeatStatus.BOOKED);
            ticketTotal += seat.getPrice();
        }
        seatRepository.saveAll(selectedSeats);

        List<BookingResponse.FoodItemResponse> foodResponses = buildValidatedFoodItems(request.getFoodItems());
        int foodTotal = foodResponses.stream().mapToInt(BookingResponse.FoodItemResponse::getSubtotal).sum();
        int convenienceFee = (int) Math.round(ticketTotal * 0.05);
        int taxAmount = (int) Math.round(convenienceFee * 0.18);

        int pointsUsed = 0;
        int rewardDiscount = 0;
        if (request.isUseRewards()) {
            int totalBeforeDiscount = ticketTotal + foodTotal + convenienceFee + taxAmount;
            int maxAffordablePts = (totalBeforeDiscount / 20) * 100;
            int availableHundreds = (user.getLoyaltyPoints() / 100) * 100;
            pointsUsed = Math.min(availableHundreds, maxAffordablePts);
            rewardDiscount = (pointsUsed / 100) * 20;
        }

        int pointsEarned = ticketTotal / 100;
        int updatedPoints = Math.max(0, user.getLoyaltyPoints() - pointsUsed + pointsEarned);
        user.setLoyaltyPoints(updatedPoints);
        userRepository.save(user);

        int grandTotal = Math.max(0, ticketTotal + foodTotal + convenienceFee + taxAmount - rewardDiscount);
        String paymentMethod = request.getPaymentMethod() != null && !request.getPaymentMethod().isBlank()
            ? request.getPaymentMethod().trim()
            : "UPI";

        Booking booking = new Booking();
        booking.setBookingCode("CS" + System.currentTimeMillis() + ThreadLocalRandom.current().nextInt(10, 99));
        booking.setUser(user);
        booking.setShow(show);
        booking.setFoodItemsJson(serializeFoodItems(foodResponses));
        booking.setTicketTotal(ticketTotal);
        booking.setFoodTotal(foodTotal);
        booking.setConvenienceFee(convenienceFee);
        booking.setTaxAmount(taxAmount);
        booking.setRewardDiscount(rewardDiscount);
        booking.setPointsUsed(pointsUsed);
        booking.setPointsEarned(pointsEarned);
        booking.setTotalAmount(grandTotal);
        booking.setPaymentMethod(paymentMethod);
        booking.setPaymentStatus("DEMO_CONFIRMED");
        booking.setBookingStatus(BookingStatus.CONFIRMED);

        for (Seat seat : selectedSeats) {
            booking.addBookingSeat(new BookingSeat(seat, seat.getSeatNumber(), seat.getPrice()));
        }

        Booking savedBooking = bookingRepository.save(booking);
        return toResponse(savedBooking, foodResponses);
    }

    public List<BookingResponse> getUserBookings(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        return bookingRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
            .map(booking -> toResponse(booking, deserializeFoodItems(booking.getFoodItemsJson())))
            .toList();
    }

    public BookingResponse getBookingByIdOrCode(String idOrCode, String userEmail, boolean isAdmin) {
        Booking booking = resolveBooking(idOrCode);
        if (!isAdmin && !booking.getUser().getEmail().equalsIgnoreCase(userEmail)) {
            throw new AccessDeniedException("You are not authorized to view this booking.");
        }
        return toResponse(booking, deserializeFoodItems(booking.getFoodItemsJson()));
    }

    public List<BookingResponse> getAllBookings() {
        return bookingRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(booking -> toResponse(booking, deserializeFoodItems(booking.getFoodItemsJson())))
            .toList();
    }

    @Transactional
    public BookingResponse cancelBooking(String idOrCode, String userEmail, boolean isAdmin) {
        Booking booking = resolveBooking(idOrCode);
        if (!isAdmin && !booking.getUser().getEmail().equalsIgnoreCase(userEmail)) {
            throw new AccessDeniedException("You are not authorized to cancel this booking.");
        }
        if (booking.getBookingStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("This booking is already cancelled.");
        }

        booking.setBookingStatus(BookingStatus.CANCELLED);

        List<Seat> seatsToRelease = new ArrayList<>();
        for (BookingSeat bs : booking.getBookingSeats()) {
            Seat seat = bs.getSeat();
            seat.setStatus(SeatStatus.AVAILABLE);
            seatsToRelease.add(seat);
        }
        seatRepository.saveAll(seatsToRelease);

        User owner = booking.getUser();
        int adjustedPoints = Math.max(0, owner.getLoyaltyPoints() - booking.getPointsEarned() + booking.getPointsUsed());
        owner.setLoyaltyPoints(adjustedPoints);
        userRepository.save(owner);

        Booking saved = bookingRepository.save(booking);
        return toResponse(saved, deserializeFoodItems(saved.getFoodItemsJson()));
    }

    private Booking resolveBooking(String idOrCode) {
        if (idOrCode != null && idOrCode.chars().allMatch(Character::isDigit)) {
            Long id = Long.parseLong(idOrCode);
            return bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with id: " + id));
        }
        return bookingRepository.findByBookingCode(idOrCode)
            .orElseThrow(() -> new ResourceNotFoundException("Booking not found with code: " + idOrCode));
    }

    private List<BookingResponse.FoodItemResponse> buildValidatedFoodItems(List<BookingRequest.FoodItemDto> requested) {
        if (requested == null || requested.isEmpty()) {
            return List.of();
        }
        Map<String, Integer> aggregated = new LinkedHashMap<>();
        for (BookingRequest.FoodItemDto item : requested) {
            if (item == null || item.getId() == null || item.getQuantity() <= 0) {
                continue;
            }
            String key = item.getId().trim().toLowerCase();
            if (!FOOD_CATALOG.containsKey(key)) {
                throw new IllegalArgumentException("Unknown food item: " + item.getId());
            }
            aggregated.merge(key, item.getQuantity(), Integer::sum);
        }

        List<BookingResponse.FoodItemResponse> responses = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : aggregated.entrySet()) {
            MenuCatalogItem catalogItem = FOOD_CATALOG.get(entry.getKey());
            responses.add(new BookingResponse.FoodItemResponse(
                catalogItem.id(),
                catalogItem.name(),
                entry.getValue(),
                catalogItem.price()
            ));
        }
        return responses;
    }

    private String serializeFoodItems(List<BookingResponse.FoodItemResponse> items) {
        try {
            return objectMapper.writeValueAsString(items);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private List<BookingResponse.FoodItemResponse> deserializeFoodItems(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<BookingResponse.FoodItemResponse>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private BookingResponse toResponse(Booking booking, List<BookingResponse.FoodItemResponse> food) {
        Show show = booking.getShow();
        List<String> seatNumbers = booking.getBookingSeats().stream()
            .map(BookingSeat::getSeatNumber)
            .toList();

        BookingResponse dto = new BookingResponse();
        dto.setId(booking.getId());
        dto.setBookingCode(booking.getBookingCode());
        dto.setShowId(show.getId());
        dto.setMovieId(show.getMovie().getId());
        dto.setMovie(show.getMovie().getTitle());
        dto.setMoviePoster(show.getMovie().getPosterUrl());
        dto.setTheatre(show.getTheatre().getName());
        dto.setTheatreLocation(show.getTheatre().getLocation());
        dto.setDate(show.getShowDate().toString());
        dto.setShowtime(show.getShowTime());
        dto.setSeats(seatNumbers);
        dto.setSeatCount(seatNumbers.size());
        dto.setFood(food);
        dto.setTicketTotal(booking.getTicketTotal());
        dto.setFoodTotal(booking.getFoodTotal());
        dto.setConvenienceFee(booking.getConvenienceFee());
        dto.setTax(booking.getTaxAmount());
        dto.setRewardDiscount(booking.getRewardDiscount());
        dto.setPointsUsed(booking.getPointsUsed());
        dto.setPointsEarned(booking.getPointsEarned());
        dto.setUpdatedUserPoints(booking.getUser().getLoyaltyPoints());
        dto.setTotalAmount(booking.getTotalAmount());
        dto.setPaymentMethod(booking.getPaymentMethod());
        dto.setPaymentStatus(booking.getPaymentStatus());
        dto.setBookingStatus(booking.getBookingStatus().name());
        dto.setCustomerName(booking.getUser().getFullName());
        dto.setCustomerEmail(booking.getUser().getEmail());
        dto.setBookingDate(booking.getCreatedAt() != null ? booking.getCreatedAt().toString() : "");
        return dto;
    }
}
