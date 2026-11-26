import http.server, socketserver, urllib.parse, urllib.request, urllib.error, json, os, base64, re, webbrowser, time, threading

def load_dotenv(path=".env"):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8-sig") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ[k.strip()] = v.strip().strip('"').strip("'")

load_dotenv()

TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_FROM = os.environ.get("TWILIO_FROM_NUMBER", "").strip()
DEFAULT_PHONE = os.environ.get("DEFAULT_FARMER_PHONE", "").strip()
PUBLIC_URL = os.environ.get("TWILIO_PUBLIC_BASE_URL", "http://localhost:8080").strip()

def is_configured():
    return (
        TWILIO_SID.startswith("AC") and "xxx" not in TWILIO_SID.lower()
        and len(TWILIO_TOKEN) > 10 and "xxx" not in TWILIO_TOKEN.lower()
        and TWILIO_FROM.startswith("+") and "xxx" not in TWILIO_FROM.lower()
    )

def normalize_phone(raw):
    if not raw:
        return ""
    digits = re.sub(r"[^\d+]", "", str(raw))
    if len(digits) == 10 and digits.isdigit():
        return "+91" + digits
    if len(digits) == 12 and digits.startswith("91"):
        return "+" + digits
    if digits.startswith("+") and len(digits) >= 11:
        return digits
    return ""

def extract_phone(obj):
    if isinstance(obj, dict):
        for k in ["to", "phone", "toNumber", "farmerPhone", "primaryPhone", "mobile", "contact", "recipient", "number"]:
            if obj.get(k):
                val = extract_phone(obj[k])
                if val:
                    return val
        for v in obj.values():
            val = extract_phone(v)
            if val:
                return val
    elif isinstance(obj, list):
        for item in obj:
            val = extract_phone(item)
            if val:
                return val
    elif isinstance(obj, str):
        return normalize_phone(obj)
    return ""

def twilio_api_post(endpoint, form_dict):
    data = urllib.parse.urlencode(form_dict).encode("utf-8")
    url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/{endpoint}"
    req = urllib.request.Request(url, data=data)
    auth = base64.b64encode(f"{TWILIO_SID}:{TWILIO_TOKEN}".encode()).decode()
    req.add_header("Authorization", f"Basic {auth}")
    with urllib.request.urlopen(req, timeout=12) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))

class UnifiedHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({
                "ok": True,
                "status": "online",
                "twilioConfigured": is_configured(),
                "fromNumber": TWILIO_FROM,
                "publicBaseUrl": PUBLIC_URL
            }).encode())
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path_lower = parsed.path.lower()
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        print(f"[POST {parsed.path}] {raw}")

        try:
            body = json.loads(raw) if raw else {}
        except Exception:
            body = {}

        to_num = extract_phone(body) or normalize_phone(DEFAULT_PHONE)

        if "video" in path_lower:
            room_url = f"https://meet.jit.si/AgriShield-LiveFarm-{int(time.time())}"
            webbrowser.open(room_url)
            note = f"Live WebRTC room opened: {room_url}"
            if is_configured() and to_num:
                try:
                    twilio_api_post("Messages.json", {
                        "To": to_num,
                        "From": TWILIO_FROM,
                        "Body": f"AgriShield AI Live Farm Video Inspection: Join now -> {room_url}"
                    })
                    note = f"Live video opened & SMS link sent to {to_num}"
                except Exception as e:
                    note = f"Live video opened (SMS error: {e})"
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "url": room_url, "videoUrl": room_url, "message": note}).encode())
            return

        if not is_configured():
            err = "Real Twilio keys missing in .env file! Open .env and paste your actual TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER."
            print(f"[CONFIG ERROR] {err}")
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": False, "error": err}).encode())
            return

        if not to_num:
            err = "No recipient phone number provided. Set DEFAULT_FARMER_PHONE=+91... in .env or enter it on the page."
            print(f"[PHONE ERROR] {err}")
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": False, "error": err}).encode())
            return

        msg = (
            body.get("message")
            or body.get("issue")
            or body.get("alert")
            or "Critical farm alert from AgriShield AI. Soil moisture or sensor reading is below normal. Please inspect your farm immediately."
        )
        try:
            safe_msg = str(msg).replace("&", "and").replace("<", "").replace(">", "")
            twiml = f'<Response><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">{safe_msg}</Say></Response>'
            _, res = twilio_api_post("Calls.json", {"To": to_num, "From": TWILIO_FROM, "Twiml": twiml})
            print(f"[TWILIO CALL RINGING] To={to_num} | SID={res.get('sid')}")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "callSid": res.get("sid"), "status": "queued", "message": f"Calling {to_num}"}).encode())
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", errors="ignore")
            print(f"[TWILIO REJECTED] {detail}")
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": False, "error": detail}).encode())

def serve_port(port):
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", port), UnifiedHandler) as httpd:
        httpd.serve_forever()

print(f"Twilio Configured: {is_configured()} | From: {TWILIO_FROM or 'NOT SET'} | Default To: {DEFAULT_PHONE or 'NOT SET'}")
print("Listening on BOTH http://localhost:5500 and http://localhost:8080 ...")
threading.Thread(target=serve_port, args=(8080,), daemon=True).start()
serve_port(5500)
