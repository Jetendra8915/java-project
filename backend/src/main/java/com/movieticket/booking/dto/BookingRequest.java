package com.movieticket.booking.dto;

import java.util.ArrayList;
import java.util.List;

public class BookingRequest {

    private Long showId;
    private List<String> seatNumbers = new ArrayList<>();
    private List<FoodItemDto> foodItems = new ArrayList<>();
    private boolean useRewards;
    private String paymentMethod;

    public static class FoodItemDto {
        private String id;
        private int quantity;

        public FoodItemDto() {
        }

        public FoodItemDto(String id, int quantity) {
            this.id = id;
            this.quantity = quantity;
        }

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public int getQuantity() {
            return quantity;
        }

        public void setQuantity(int quantity) {
            this.quantity = quantity;
        }
    }

    public Long getShowId() {
        return showId;
    }

    public void setShowId(Long showId) {
        this.showId = showId;
    }

    public List<String> getSeatNumbers() {
        return seatNumbers;
    }

    public void setSeatNumbers(List<String> seatNumbers) {
        this.seatNumbers = seatNumbers;
    }

    public List<FoodItemDto> getFoodItems() {
        return foodItems;
    }

    public void setFoodItems(List<FoodItemDto> foodItems) {
        this.foodItems = foodItems;
    }

    public boolean isUseRewards() {
        return useRewards;
    }

    public void setUseRewards(boolean useRewards) {
        this.useRewards = useRewards;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }
}
