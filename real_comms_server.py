import http.server, socketserver, urllib.parse, urllib.request, urllib.error, json, os, base64, re, webbrowser, time

TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_FROM = os.environ.get("TWILIO_FROM_NUMBER", "").strip()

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
    if not (TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM):
        raise ValueError("TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER is empty in terminal environment.")
    data = urllib.parse.urlencode(form_dict).encode("utf-8")
    url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/{endpoint}"
    req = urllib.request.Request(url, data=data)
    auth = base64.b64encode(f"{TWILIO_SID}:{TWILIO_TOKEN}".encode()).decode()
    req.add_header("Authorization", f"Basic {auth}")
    with urllib.request.urlopen(req, timeout=12) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))

class RealCommsHandler(http.server.SimpleHTTPRequestHandler):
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
            self.wfile.write(json.dumps({
                "ok": True,
                "twilioConfigured": bool(TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM),
                "fromNumber": TWILIO_FROM
            }).encode())
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path_lower = parsed.path.lower()
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        print(f"[REQUEST] {parsed.path} -> {raw}")

        try:
            body = json.loads(raw) if raw else {}
        except Exception:
            body = {}

        to_num = extract_phone(body)

        # 1. Real Live Video Assistance (Opens real WebRTC Video Call + Sends SMS/Call link to Farmer)
        if "video" in path_lower:
            room_id = f"AgriShield-LiveFarm-{int(time.time())}"
            video_url = f"https://meet.jit.si/{room_id}"
            webbrowser.open(video_url)
            sms_status = "Live WebRTC room opened in browser"
            if to_num and TWILIO_SID and TWILIO_TOKEN and TWILIO_FROM:
                try:
                    twilio_api_post("Messages.json", {
                        "To": to_num,
                        "From": TWILIO_FROM,
                        "Body": f"AgriShield AI Live Farm Video Inspection: Join now -> {video_url}"
                    })
                    sms_status = f"Live WebRTC room opened & SMS link sent to {to_num}"
                except Exception as e:
                    sms_status = f"Live WebRTC room opened (SMS note: {e})"

            print(f"[REAL LIVE VIDEO] {video_url} | {sms_status}")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({
                "ok": True,
                "videoUrl": video_url,
                "roomUrl": video_url,
                "url": video_url,
                "message": sms_status
            }).encode())
            return

        # 2 & 3. Real Automatic Twilio Call & Call Primary Farmer
        if "twilio" in path_lower or "call" in path_lower:
            msg = (
                body.get("message")
                or body.get("issue")
                or body.get("alert")
                or body.get("reason")
                or "Critical farm alert from AgriShield AI. Soil moisture or sensor reading is abnormal. Please check your farm immediately."
            )
            if not to_num:
                err = "Enter a valid 10-digit or +91 farmer phone number in the dashboard first."
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": err}).encode())
                return

            try:
                safe_msg = str(msg).replace("&", "and").replace("<", "").replace(">", "")
                twiml = f'<Response><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">{safe_msg}</Say></Response>'
                status_code, res_json = twilio_api_post("Calls.json", {
                    "To": to_num,
                    "From": TWILIO_FROM,
                    "Twiml": twiml
                })
                print(f"[REAL TWILIO CALL RINGING] To: {to_num} | CallSid: {res_json.get('sid')}")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({
                    "ok": True,
                    "callSid": res_json.get("sid"),
                    "to": to_num,
                    "status": res_json.get("status", "queued"),
                    "message": f"Real Twilio call initiated to {to_num}"
                }).encode())
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", errors="ignore")
                print(f"[TWILIO API REJECTED] {detail}")
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": detail}).encode())
            except Exception as e:
                print(f"[ERROR] {e}")
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode())
            return

        self.send_response(404)
        self.end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", 8080), RealCommsHandler) as httpd:
    print("AgriShield REAL Twilio + Live Video Server active on http://localhost:8080")
    httpd.serve_forever()
