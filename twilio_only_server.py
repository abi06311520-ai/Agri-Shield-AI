import http.server, socketserver, urllib.parse, urllib.request, urllib.error, json, os, base64, re

TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_FROM = os.environ.get("TWILIO_FROM_NUMBER", "").strip()

def extract_phone(obj):
    # Recursively find any phone number field or 10-13 digit string in payload
    if isinstance(obj, dict):
        for k in ["to", "phone", "toNumber", "farmerPhone", "mobile", "contact", "recipient", "number"]:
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
        digits = re.sub(r"[^\d+]", "", obj)
        if len(digits) == 10 and digits.isdigit():
            return "+91" + digits
        if len(digits) == 12 and digits.startswith("91"):
            return "+" + digits
        if digits.startswith("+") and len(digits) >= 11:
            return digits
    return ""

class TwilioOnlyHandler(http.server.SimpleHTTPRequestHandler):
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
        if parsed.path == "/api/farm/status":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "status": "online"}).encode())
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if "twilio" in parsed.path.lower() or "call" in parsed.path.lower():
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length).decode("utf-8") if length else "{}"
            print(f"[INCOMING PAYLOAD] {parsed.path} -> {raw}")
            try:
                body = json.loads(raw)
            except Exception:
                body = {}

            to_num = extract_phone(body)
            msg = (
                body.get("message")
                or body.get("issue")
                or body.get("alert")
                or body.get("reason")
                or "Critical farm alert from AgriShield AI. Please inspect your farm immediately."
            )

            if not to_num:
                err_msg = "No valid farmer phone number found in request payload. Enter +91XXXXXXXXXX in Farmer Contact."
                print(f"[PHONE MISSING] {err_msg}")
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": err_msg}).encode())
                return

            try:
                safe_msg = str(msg).replace("&", "and").replace("<", "").replace(">", "")
                twiml = f'<Response><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">{safe_msg}</Say></Response>'
                data = urllib.parse.urlencode({"To": to_num, "From": TWILIO_FROM, "Twiml": twiml}).encode("utf-8")
                req = urllib.request.Request(f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Calls.json", data=data)
                auth = base64.b64encode(f"{TWILIO_SID}:{TWILIO_TOKEN}".encode()).decode()
                req.add_header("Authorization", f"Basic {auth}")

                with urllib.request.urlopen(req, timeout=10) as resp:
                    res_text = resp.read().decode("utf-8")
                    print(f"[TWILIO CALL SUCCESS] To: {to_num} | From: {TWILIO_FROM}")
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(json.dumps({"ok": True, "status": "Call initiated", "twilio": json.loads(res_text)}).encode())
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", errors="ignore")
                print(f"[TWILIO 400/ERROR DETAIL] To={to_num} From={TWILIO_FROM} -> {detail}")
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": detail}).encode())
            except Exception as e:
                print(f"[TWILIO ERROR] {e}")
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode())
            return

        self.send_response(404)
        self.end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", 8080), TwilioOnlyHandler) as httpd:
    print("Twilio-Only Backend Server running on http://localhost:8080 (No existing code modified)")
    httpd.serve_forever()
