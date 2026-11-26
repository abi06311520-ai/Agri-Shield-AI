package com.agrishield.backend.dto;

public record FarmerProfile(
        String username,
        String farmerName,
        String phoneNumber,
        String alternateFarmerName,
        String alternatePhoneNumber,
        String preferredLanguage,
        String profilePicture,
        String passwordHash
) {
}
