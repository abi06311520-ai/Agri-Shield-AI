package com.agrishield.backend.dto;

public record FarmStatusResponse(
        double soilMoisture,
        double temperature,
        boolean irrigationOn,
        boolean sensor4Ignored,
        boolean rainDetected,
        boolean rainShieldDeployed,
        boolean intruderDetected,
        boolean alarmActive,
        boolean cyberAttackBlocked,
        String lastSecurityAlert
) {
}
