package com.movieticket.booking.service;

import com.movieticket.booking.config.JwtUtil;
import com.movieticket.booking.dto.AuthResponse;
import com.movieticket.booking.dto.LoginRequest;
import com.movieticket.booking.dto.RegisterRequest;
import com.movieticket.booking.dto.UserProfileResponse;
import com.movieticket.booking.enums.Role;
import com.movieticket.booking.model.User;
import com.movieticket.booking.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request == null || isBlank(request.getFullName()) || isBlank(request.getEmail()) || isBlank(request.getPassword())) {
            throw new IllegalArgumentException("Full name, email, and password are required.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (request.getPassword().length() < 4) {
            throw new IllegalArgumentException("Password must be at least 4 characters long.");
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalStateException("An account with this email already exists.");
        }

        User user = new User(
            request.getFullName().trim(),
            normalizedEmail,
            request.getPhone() != null ? request.getPhone().trim() : "",
            passwordEncoder.encode(request.getPassword()),
            Role.USER,
            120
        );

        User saved = userRepository.save(user);
        String token = jwtUtil.generateToken(saved);
        return new AuthResponse(token, UserProfileResponse.from(saved));
    }

    public AuthResponse login(LoginRequest request) {
        if (request == null || isBlank(request.getEmail()) || isBlank(request.getPassword())) {
            throw new IllegalArgumentException("Email and password are required.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() -> new BadCredentialsException("Invalid email or password."));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BadCredentialsException("Invalid email or password.");
        }

        String token = jwtUtil.generateToken(user);
        return new AuthResponse(token, UserProfileResponse.from(user));
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
