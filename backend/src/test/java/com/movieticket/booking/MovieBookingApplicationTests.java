package com.movieticket.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class MovieBookingApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void publicCatalogShowsAndSeatsAreSeeded() throws Exception {
        MvcResult moviesRes = mockMvc.perform(get("/api/movies"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(8))))
            .andReturn();

        JsonNode movies = objectMapper.readTree(moviesRes.getResponse().getContentAsString());
        long movieId = movies.get(0).get("id").asLong();

        mockMvc.perform(get("/api/shows/theatres"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));

        MvcResult showsRes = mockMvc.perform(get("/api/shows/movie/" + movieId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
            .andReturn();

        JsonNode shows = objectMapper.readTree(showsRes.getResponse().getContentAsString());
        long showId = shows.get(0).get("id").asLong();

        mockMvc.perform(get("/api/shows/" + showId + "/seats"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(60)));

        mockMvc.perform(get("/api/shows/" + showId + "/recommend").param("count", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.recommendedSeats", hasSize(2)));
    }

    @Test
    void fullBookingLifecycleWithSeatLockingRewardsAndCancellation() throws Exception {
        String registerEmail = "testuser" + System.currentTimeMillis() + "@cinesmart.com";
        Map<String, Object> registerPayload = Map.of(
            "fullName", "Test Viewer",
            "email", registerEmail,
            "phone", "+91 99999 88888",
            "password", "pass1234"
        );

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(registerPayload)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.token", not(emptyString())))
            .andExpect(jsonPath("$.user.loyaltyPoints").value(120))
            .andReturn();

        String userToken = objectMapper.readTree(regRes.getResponse().getContentAsString())
            .get("token").asText();

        // Pick a show for movie 1 on tomorrow's date so all seats start AVAILABLE
        String tomorrow = LocalDate.now().plusDays(1).toString();
        MvcResult showsRes = mockMvc.perform(get("/api/shows/movie/1").param("date", tomorrow))
            .andExpect(status().isOk())
            .andReturn();
        long showId = objectMapper.readTree(showsRes.getResponse().getContentAsString())
            .get(0).get("id").asLong();

        // Create booking for C4, C5 (regular seats) + 1 Classic Popcorn + useRewards=true
        Map<String, Object> bookingPayload = Map.of(
            "showId", showId,
            "seatNumbers", List.of("C4", "C5"),
            "foodItems", List.of(Map.of("id", "popcorn", "quantity", 1)),
            "useRewards", true,
            "paymentMethod", "UPI"
        );

        MvcResult bookRes = mockMvc.perform(post("/api/bookings")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(bookingPayload)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.bookingCode", startsWith("CS")))
            .andExpect(jsonPath("$.bookingStatus").value("CONFIRMED"))
            .andExpect(jsonPath("$.foodTotal").value(150))
            .andExpect(jsonPath("$.rewardDiscount").value(20))
            .andExpect(jsonPath("$.pointsUsed").value(100))
            .andReturn();

        JsonNode createdBooking = objectMapper.readTree(bookRes.getResponse().getContentAsString());
        long bookingId = createdBooking.get("id").asLong();

        // Attempting to book an already booked seat (C4) must return 409 Conflict
        Map<String, Object> duplicatePayload = Map.of(
            "showId", showId,
            "seatNumbers", List.of("C4"),
            "foodItems", List.of(),
            "useRewards", false,
            "paymentMethod", "Card"
        );
        mockMvc.perform(post("/api/bookings")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(duplicatePayload)))
            .andExpect(status().isConflict());

        // User can view own bookings and profile
        mockMvc.perform(get("/api/bookings/my")
                .header("Authorization", "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(put("/api/users/me")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Test Viewer Updated",
                    "email", registerEmail,
                    "phone", "+91 88888 77777"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.fullName").value("Test Viewer Updated"));

        // Cancel booking -> frees C4 & C5 and restores points
        mockMvc.perform(put("/api/bookings/" + bookingId + "/cancel")
                .header("Authorization", "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.bookingStatus").value("CANCELLED"));

        // Seat C4 can now be booked again
        mockMvc.perform(post("/api/bookings")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(duplicatePayload)))
            .andExpect(status().isCreated());
    }

    @Test
    void adminEndpointsEnforceRbacAndCrudWorks() throws Exception {
        // Login as standard user -> must receive 403 on admin endpoints
        MvcResult userLogin = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "aarav@cinesmart.com",
                    "password", "user123"
                ))))
            .andExpect(status().isOk())
            .andReturn();
        String userToken = objectMapper.readTree(userLogin.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/admin/dashboard")
                .header("Authorization", "Bearer " + userToken))
            .andExpect(status().isForbidden());

        // Login as admin
        MvcResult adminLogin = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", "admin@cinesmart.com",
                    "password", "admin123"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.user.role").value("ADMIN"))
            .andReturn();
        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/admin/dashboard")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.activeMovies", greaterThanOrEqualTo(8)));

        // Admin creates movie
        MvcResult createMovieRes = mockMvc.perform(post("/api/admin/movies")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "title", "Inception",
                    "genre", "Sci-Fi • Thriller",
                    "language", "English",
                    "duration", "2h 28m",
                    "rating", 8.8
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        long newMovieId = objectMapper.readTree(createMovieRes.getResponse().getContentAsString()).get("id").asLong();

        // Admin schedules show for new movie
        MvcResult createShowRes = mockMvc.perform(post("/api/admin/shows")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "movieId", newMovieId,
                    "theatreId", 1,
                    "showDate", LocalDate.now().plusDays(3).toString(),
                    "showTime", "18:30",
                    "regularPrice", 260
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.showTime").value("06:30 PM"))
            .andReturn();
        long newShowId = objectMapper.readTree(createShowRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/shows/" + newShowId + "/seats"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(60)));

        // Admin deletes show and movie cleanly
        mockMvc.perform(delete("/api/admin/shows/" + newShowId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        mockMvc.perform(delete("/api/admin/movies/" + newMovieId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());
    }
}
