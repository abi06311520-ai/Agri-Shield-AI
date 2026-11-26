package com.agrishield.backend.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.agrishield.backend.dto.AnomalyRequest;
import com.agrishield.backend.dto.FarmStatusResponse;
import com.agrishield.backend.dto.FarmerProfile;
import com.agrishield.backend.service.FarmCallService;
import com.agrishield.backend.service.FarmService;

@RestController
@RequestMapping("/api/farm")
@CrossOrigin(origins = "*")
public class FarmController {

    private final FarmService farmService;
    private final FarmCallService farmCallService;

    public FarmController(FarmService farmService, FarmCallService farmCallService) {
        this.farmService = farmService;
        this.farmCallService = farmCallService;
    }

    @GetMapping("/status")
    public ResponseEntity<FarmStatusResponse> getStatus() {
        return ResponseEntity.ok(farmService.getStatus());
    }

    @PostMapping("/irrigation")
    public ResponseEntity<Map<String, Object>> controlIrrigation(
            @RequestParam boolean on,
            @RequestParam(defaultValue = "false") boolean biometricVerified
    ) {
        return ResponseEntity.ok(farmService.updateIrrigation(on, biometricVerified));
    }

    @PostMapping("/sensor-data")
    public ResponseEntity<?> updateSensorData(
            @RequestParam double soilMoisture,
            @RequestParam double temperature,
            @RequestParam(defaultValue = "true") boolean sensor4Ignored,
            @RequestParam(defaultValue = "false") boolean rainDetected,
            @RequestParam(defaultValue = "false") boolean intruderDetected
    ) {
        try {
            FarmStatusResponse response = farmService.updateSensorData(
                    soilMoisture,
                    temperature,
                    sensor4Ignored,
                    rainDetected,
                    intruderDetected
            );
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false, "message", exception.getMessage())
            );
        }
    }

    @PostMapping("/rain-shield")
    public ResponseEntity<Map<String, Object>> controlRainShield(
            @RequestParam boolean deploy
    ) {
        return ResponseEntity.ok(farmService.controlRainShield(deploy));
    }

    @PostMapping("/alarm/reset")
    public ResponseEntity<Map<String, Object>> resetAlarm(
            @RequestParam(defaultValue = "false") boolean biometricVerified
    ) {
        return ResponseEntity.ok(farmService.resetIntrusionAlarm(biometricVerified));
    }

    @PostMapping("/anomaly-call")
    public ResponseEntity<FarmCallService.CallStatus> startAnomalyCall(
            @RequestBody AnomalyRequest anomaly
    ) {
        return ResponseEntity.ok(farmCallService.startCall(anomaly));
    }

    @GetMapping(value = "/twilio/voice", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> twilioVoice(@RequestParam String contextId) {
        return ResponseEntity.ok(farmCallService.voiceXml(contextId));
    }

    @PostMapping(value = "/twilio/gather", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> twilioGather(
            @RequestParam String contextId,
            @RequestParam(name = "SpeechResult", required = false) String speechResult,
            @RequestParam(name = "Digits", required = false) String digits
    ) {
        return ResponseEntity.ok(farmCallService.processGather(contextId, speechResult, digits));
    }

    @GetMapping("/twilio/status")
    public ResponseEntity<FarmCallService.CallStatus> twilioStatus(@RequestParam String contextId) {
        return ResponseEntity.ok(farmCallService.status(contextId));
    }

    @PostMapping("/farmer/profile")
    public ResponseEntity<?> saveFarmerProfile(@RequestBody FarmerProfile profile) {
        try {
            return ResponseEntity.ok(farmService.saveFarmerProfile(profile));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(
                    Map.of("success", false, "message", exception.getMessage())
            );
        }
    }

    @GetMapping("/farmer/profile")
    public ResponseEntity<FarmerProfile> getFarmerProfile() {
        FarmerProfile profile = farmService.getFarmerProfile();
        return profile == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(profile);
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(farmService.getHealth());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatusException(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).body(
                Map.of("success", false, "message", exception.getReason() == null ? "Request failed" : exception.getReason())
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleException(Exception exception) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("success", false, "message", "Internal server error")
        );
    }
}
