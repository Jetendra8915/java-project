import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        movies: resolve(__dirname, "movies.html"),
        "movie-details": resolve(__dirname, "movie-details.html"),
        "seat-selection": resolve(__dirname, "seat-selection.html"),
        checkout: resolve(__dirname, "checkout.html"),
        "booking-success": resolve(__dirname, "booking-success.html"),
        login: resolve(__dirname, "login.html"),
        register: resolve(__dirname, "register.html"),
        "my-bookings": resolve(__dirname, "my-bookings.html"),
        profile: resolve(__dirname, "profile.html"),
        "theatre-3d": resolve(__dirname, "theatre-3d.html"),
        "admin-dashboard": resolve(__dirname, "admin/dashboard.html"),
        "admin-movies": resolve(__dirname, "admin/manage-movies.html"),
        "admin-shows": resolve(__dirname, "admin/manage-shows.html"),
        "admin-bookings": resolve(__dirname, "admin/manage-bookings.html")
      }
    }
  }
});
