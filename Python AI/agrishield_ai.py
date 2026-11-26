import os, time, requests
from dataclasses import dataclass

BASE_URL = os.getenv("AGRISHIELD_BACKEND_URL", "http://localhost:8080/api/farm")
AUTO_CALL=os.getenv("AGRISHIELD_AUTO_CALL", "false").lower()=="true"

@dataclass
class SensorData:
    soil_moisture: float
    temperature: float
    irrigation_on: bool
    rain_detected: bool = False
    rain_shield_deployed: bool = False
    intruder_detected: bool = False
    alarm_active: bool = False
    cyber_attack_blocked: bool = False

class OrchestratorAgent:
    def __init__(self):
        self.last_call = 0.0

    def run_cycle(self):
        try:
            js = requests.get(f"{BASE_URL}/status", timeout=5).json()
        except Exception as e:
            print("[WAITING] Backend not reachable:", e)
            return

        d = SensorData(
            soil_moisture=js.get("soilMoisture", 0.0),
            temperature=js.get("temperature", 0.0),
            irrigation_on=js.get("irrigationOn", False),
            rain_detected=js.get("rainDetected", False),
            rain_shield_deployed=js.get("rainShieldDeployed", False),
            intruder_detected=js.get("intruderDetected", False),
            alarm_active=js.get("alarmActive", False),
            cyber_attack_blocked=js.get("cyberAttackBlocked", False)
        )

        anomalies = []
        if d.soil_moisture >= 75.0 and d.irrigation_on: anomalies.append("WATER_OVERLOAD_CYBER_SABOTAGE")
        if d.cyber_attack_blocked: anomalies.append("BLOCKED_FLOODING_COMMAND")
        if d.soil_moisture < 20.0: anomalies.append("CRITICAL_DRY_SOAL_OR_SPOOFING")
        if d.rain_detected: anomalies.append("HEAVY_RAIN_DETECTED")
        if d.intruder_detected or d.alarm_active: anomalies.append("CROP_THEFT_INTRUSION")

        if not anomalies:
            print(f"[OK] Moisture: {d.soil_moisture}% | Temp: {d.temperature}C | Pump: {d.irrigation_on} | Shield: {d.rain_shield_deployed} | Alarm: {d.alarm_active}")
            return

        print(f"[ALERT - RISK HIGH] {anomalies}")
        if "WATER_OVERLOAD_CYBER_SABOTAGE" in anomalies:
            requests.post(f"{BASE_URL}/irrigation", params={"on": False, "biometricVerified": False}, timeout=5)
            print("[AI FIREWALL] Forced Pump OFF")
        if "HEAVY_RAIN_DETECTED" in anomalies and not d.rain_shield_deployed:
            requests.post(f"{BASE_URL}/rain-shield", params={"deploy": True}, timeout=5)
            print("[AI CANOPY] Deployed Heavy-Rain Shield")

if __name__ == "__main__":
    print("=== AgriShield AI Continuous Watchdog Started (Ctrl+C to stop) ===")
    agent = OrchestratorAgent()
    while True:
        agent.run_cycle()
        time.sleep(3)
