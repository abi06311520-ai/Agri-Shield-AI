package com.agrishield.backend.service;

import java.time.Instant;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import org.springframework.stereotype.Service;

import com.agrishield.backend.dto.Esp32SensorReading;
import com.agrishield.backend.dto.FarmStatusResponse;
import com.agrishield.backend.dto.FarmerProfile;
import com.agrishield.backend.dto.SensorMonitorResponse;

@Service
public class FarmService {

    private static final double FLOOD_THRESHOLD = 75.0;

    private final AtomicReference<Double> soilMoisture = new AtomicReference<>(68.0);
    private final AtomicReference<Double> temperature = new AtomicReference<>(29.5);
    private final AtomicBoolean irrigationOn = new AtomicBoolean(false);
    private final AtomicBoolean sensor4Ignored = new AtomicBoolean(true);

    private final AtomicBoolean rainDetected = new AtomicBoolean(false);
    private final AtomicBoolean rainShieldDeployed = new AtomicBoolean(false);
    private final AtomicBoolean intruderDetected = new AtomicBoolean(false);
    private final AtomicBoolean alarmActive = new AtomicBoolean(false);
    private final AtomicBoolean cyberAttackBlocked = new AtomicBoolean(false);
    private final AtomicReference<String> lastSecurityAlert = new AtomicReference<>("System Normal - Farmland Protected");

    private volatile String sensorDeviceId;
    private volatile Instant sensorLastReceivedAt;
    private volatile Instant sensorDeviceTimestamp;
    private volatile Instant lastUpdated = Instant.now();
    private volatile FarmerProfile farmerProfile;

    public FarmStatusResponse getStatus() {
        return new FarmStatusResponse(
                soilMoisture.get(),
                temperature.get(),
                irrigationOn.get(),
                sensor4Ignored.get(),
                rainDetected.get(),
                rainShieldDeployed.get(),
                intruderDetected.get(),
                alarmActive.get(),
                cyberAttackBlocked.get(),
                lastSecurityAlert.get()
        );
    }

    public SensorMonitorResponse getSensorMonitorStatus() {
        Instant receivedAt = sensorLastReceivedAt;
        boolean connected = receivedAt != null
                && receivedAt.isAfter(Instant.now().minus(Duration.ofSeconds(20)));
        String source = sensorDeviceId == null
                ? "SIMULATION"
                : connected ? "ESP32" : "ESP32_OFFLINE";

        return new SensorMonitorResponse(
                connected,
                source,
                sensorDeviceId,
                receivedAt,
                sensorDeviceTimestamp,
                getStatus()
        );
    }

    public SensorMonitorResponse updateDeviceReading(Esp32SensorReading reading) {
        if (reading == null) {
            throw new IllegalArgumentException("Sensor reading is required");
        }

        Instant deviceTimestamp = parseDeviceTimestamp(reading.timestamp());
        updateSensorData(
                reading.soilMoisture(),
                temperature.get(),
                sensor4Ignored.get(),
                reading.rainDetected(),
                reading.intruderDetected()
        );
        irrigationOn.set(reading.pumpStatus());
        sensorDeviceId = reading.deviceId();
        sensorDeviceTimestamp = deviceTimestamp;
        sensorLastReceivedAt = Instant.now();
        lastUpdated = sensorLastReceivedAt;

        return getSensorMonitorStatus();
    }

    public Map<String, Object> updateIrrigation(boolean on, boolean biometricVerified) {
        if (on && soilMoisture.get() >= FLOOD_THRESHOLD && !biometricVerified) {
            cyberAttackBlocked.set(true);
            String alertMsg = "CYBER-SABOTAGE BLOCKED: Soil moisture is already " + soilMoisture.get() + "%. Water-overload attack prevented!";
            lastSecurityAlert.set(alertMsg);
            lastUpdated = Instant.now();

            return Map.of(
                    "success", false,
                    "blocked", true,
                    "message", alertMsg,
                    "irrigationOn", irrigationOn.get(),
                    "updatedAt", lastUpdated.toString()
            );
        }

        cyberAttackBlocked.set(false);
        irrigationOn.set(on);
        lastSecurityAlert.set(on
                ? (biometricVerified ? "Biometric Obey Verified: Irrigation started by farmer." : "Irrigation turned ON safely.")
                : "Irrigation turned OFF.");
        lastUpdated = Instant.now();

        return Map.of(
                "success", true,
                "blocked", false,
                "message", lastSecurityAlert.get(),
                "irrigationOn", irrigationOn.get(),
                "updatedAt", lastUpdated.toString()
        );
    }

    public FarmStatusResponse updateSensorData(
            double newSoilMoisture,
            double newTemperature,
            boolean newSensor4Ignored,
            boolean isRaining,
            boolean isIntruder
    ) {
        validateSoilMoisture(newSoilMoisture);
        validateTemperature(newTemperature);

        soilMoisture.set(newSoilMoisture);
        temperature.set(newTemperature);
        sensor4Ignored.set(newSensor4Ignored);

        // Automated Heavy-Rain Protective Shield Logic
        rainDetected.set(isRaining);
        if (isRaining) {
            rainShieldDeployed.set(true);
            irrigationOn.set(false);
            lastSecurityAlert.set("HEAVY RAIN DETECTED: Protective Canopy Shield deployed & pump paused!");
        } else {
            rainShieldDeployed.set(false);
        }

        // Dual Intrusion Alarm Logic (Crop/Flower Theft)
        intruderDetected.set(isIntruder);
        if (isIntruder) {
            alarmActive.set(true);
            lastSecurityAlert.set("INTRUSION ALERT: Unknown person near crops! Buzzer & Website Siren ACTIVATED!");
        }

        if (!isRaining && !isIntruder && !cyberAttackBlocked.get()) {
            lastSecurityAlert.set("System Normal - Farmland Protected");
        }

        lastUpdated = Instant.now();
        return getStatus();
    }

    public Map<String, Object> controlRainShield(boolean deploy) {
        rainShieldDeployed.set(deploy);
        lastSecurityAlert.set(deploy ? "Protective Rain Canopy Shield OPENED (180°)." : "Protective Rain Canopy Shield CLOSED.");
        lastUpdated = Instant.now();
        return Map.of("success", true, "rainShieldDeployed", deploy, "message", lastSecurityAlert.get());
    }

    public Map<String, Object> resetIntrusionAlarm(boolean biometricVerified) {
        if (!biometricVerified) {
            return Map.of("success", false, "message", "Biometric Fingerprint/Face ID required to silence intrusion alarm!");
        }
        intruderDetected.set(false);
        alarmActive.set(false);
        cyberAttackBlocked.set(false);
        lastSecurityAlert.set("Alarm silenced via Biometric Verification. System Normal.");
        lastUpdated = Instant.now();
        return Map.of("success", true, "alarmActive", false, "message", lastSecurityAlert.get());
    }

    public FarmerProfile saveFarmerProfile(FarmerProfile profile) {
        validateProfile(profile);
        farmerProfile = profile;
        lastUpdated = Instant.now();
        return farmerProfile;
    }

    public FarmerProfile getFarmerProfile() {
        return farmerProfile;
    }

    public Map<String, Object> getHealth() {
        return Map.of(
                "service", "AgriShield Farm Backend",
                "status", "UP",
                "irrigationOn", irrigationOn.get(),
                "rainShieldDeployed", rainShieldDeployed.get(),
                "alarmActive", alarmActive.get(),
                "lastUpdated", lastUpdated.toString()
        );
    }

    private void validateProfile(FarmerProfile profile) {
        if (profile == null || isBlank(profile.username()) || isBlank(profile.farmerName())
                || isBlank(profile.phoneNumber()) || isBlank(profile.preferredLanguage())) {
            throw new IllegalArgumentException("Username, farmer name, primary phone number and preferred language are required");
        }

        if (!profile.phoneNumber().matches("^[+0-9][0-9\\s-]{6,19}$")) {
            throw new IllegalArgumentException("Enter a valid primary phone number");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    private void validateSoilMoisture(double value) {
        if (Double.isNaN(value) || value < 0 || value > 100) {
            throw new IllegalArgumentException("Soil moisture must be between 0 and 100");
        }
    }

    private void validateTemperature(double value) {
        if (Double.isNaN(value) || value < -50 || value > 80) {
            throw new IllegalArgumentException("Temperature must be between -50 and 80 Celsius");
        }
    }

    private Instant parseDeviceTimestamp(String timestamp) {
        try {
            return OffsetDateTime.parse(timestamp).toInstant();
        } catch (DateTimeParseException ignored) {
            try {
                return LocalDateTime.parse(timestamp)
                        .atZone(ZoneId.systemDefault())
                        .toInstant();
            } catch (DateTimeParseException exception) {
                throw new IllegalArgumentException("Timestamp must be an ISO-8601 date-time", exception);
            }
        }
    }
}
