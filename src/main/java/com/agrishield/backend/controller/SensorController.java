package com.agrishield.backend.controller;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import jakarta.validation.Valid;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.agrishield.backend.dto.Esp32SensorReading;
import com.agrishield.backend.dto.SensorMonitorResponse;
import com.agrishield.backend.service.FarmService;

@RestController
@RequestMapping("/api/v1/sensors")
@CrossOrigin(origins = {"http://localhost:5500", "http://127.0.0.1:5500"})
public class SensorController {

    private final FarmService farmService;
    private final String sensorApiKey;

    public SensorController(
            FarmService farmService,
            @Value("${AGRISHIELD_SENSOR_API_KEY:}") String sensorApiKey
    ) {
        this.farmService = farmService;
        this.sensorApiKey = sensorApiKey;
    }

    @GetMapping("/status")
    public ResponseEntity<SensorMonitorResponse> getMonitorStatus() {
        return ResponseEntity.ok(farmService.getSensorMonitorStatus());
    }

    @PostMapping("/readings")
    public ResponseEntity<SensorMonitorResponse> receiveReading(
            @RequestHeader(value = "X-Device-Key", required = false) String deviceKey,
            @Valid @RequestBody Esp32SensorReading reading
    ) {
        if (sensorApiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Sensor ingestion is disabled until AGRISHIELD_SENSOR_API_KEY is configured"
            );
        }

        if (deviceKey == null || !MessageDigest.isEqual(
                sensorApiKey.getBytes(StandardCharsets.UTF_8),
                deviceKey.getBytes(StandardCharsets.UTF_8)
        )) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid device key");
        }

        try {
            return ResponseEntity.ok(farmService.updateDeviceReading(reading));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, exception.getMessage(), exception);
        }
    }
}
