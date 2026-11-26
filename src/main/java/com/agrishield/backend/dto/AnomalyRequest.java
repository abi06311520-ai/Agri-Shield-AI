package com.agrishield.backend.dto;

public record AnomalyRequest(
        String sensorId,
        double soilMoisture,
        String anomalyType,
        String actionDescription
) {
}
