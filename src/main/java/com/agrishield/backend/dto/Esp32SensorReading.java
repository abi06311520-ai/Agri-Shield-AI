package com.agrishield.backend.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record Esp32SensorReading(
        @NotBlank
        @Size(max = 64)
        @Pattern(regexp = "^[A-Za-z0-9_-]+$")
        String deviceId,
        @NotNull
        @DecimalMin("0.0")
        @DecimalMax("100.0")
        Double soilMoisture,
        @NotNull Boolean rainDetected,
        @NotNull Boolean intruderDetected,
        @NotNull Boolean pumpStatus,
        @NotBlank
        @Size(max = 40)
        String timestamp
) {
}
