package com.agrishield.backend.dto;

import java.time.Instant;

public record SensorMonitorResponse(
        boolean connected,
        String source,
        String deviceId,
        Instant receivedAt,
        Instant deviceTimestamp,
        FarmStatusResponse readings
) {
}
