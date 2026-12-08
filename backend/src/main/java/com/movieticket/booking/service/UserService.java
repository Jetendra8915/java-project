package com.movieticket.booking.service;

import com.movieticket.booking.config.JwtUtil;
import com.movieticket.booking.dto.UpdateProfileRequest;
import com.movieticket.booking.dto.UserProfileResponse;
import com.movieticket.booking.exception.ResourceNotFoundException;
import com.movieticket.booking.model.User;
import com.movieticket.booking.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;

    public UserService(UserRepository userRepository, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.jwtUtil = jwtUtil;
    }

    public UserProfileResponse getProfile(String email) {
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(String currentEmail, UpdateProfileRequest request) {
        if (request == null || request.getFullName() == null || request.getFullName().isBlank()
            || request.getEmail() == null || request.getEmail().isBlank()) {
            throw new IllegalArgumentException("Full name and email are required.");
        }

        User user = userRepository.findByEmail(currentEmail)
            .orElseThrow(() -> new ResourceNotFoundException("User account not found."));

        String newEmail = request.getEmail().trim().toLowerCase();
        boolean emailChanged = !user.getEmail().equalsIgnoreCase(newEmail);
        if (emailChanged && userRepository.existsByEmail(newEmail)) {
            throw new IllegalStateException("Another account already uses this email.");
        }

        user.setFullName(request.getFullName().trim());
        user.setEmail(newEmail);
        user.setPhone(request.getPhone() != null ? request.getPhone().trim() : "");

        User saved = userRepository.save(user);
        UserProfileResponse response = UserProfileResponse.from(saved);
        if (emailChanged) {
            response.setToken(jwtUtil.generateToken(saved));
        }
        return response;
    }
}
