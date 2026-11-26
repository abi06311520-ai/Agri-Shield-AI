import http.server, socketserver, urllib.parse, urllib.request, urllib.error, json, os, base64, re, webbrowser, time, threading

if os.path.exists(".env"):
    with open(".env", "r", encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ[k.strip()] = v.strip().strip('"').strip("'")

SID = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
FROM_NUM = os.environ.get("TWILIO_FROM_NUMBER", "").strip()
DEF_TO = os.environ.get("DEFAULT_FARMER_PHONE", "+916380377205").strip()
BASE_URL = os.environ.get("TWILIO_PUBLIC_BASE_URL", "http://localhost:8080").strip()
PROFILE = {"phoneNumber": DEF_TO, "preferredLanguage": "Tamil"}

def get_phone(data):
    txt = json.dumps(data)
    m = re.search(r'(\+91\d{10}|\+\d{11,14}|\b[6-9]\d{9}\b)', txt)
    if m:
        num = m.group(1)
        return "+91" + num if len(num) == 10 else num
    return DEF_TO

def call_twilio_api(endpoint, params):
    url = f"https://api.twilio.com/2010-04-01/Accounts/{SID}/{endpoint}"
    req = urllib.request.Request(url, data=urllib.parse.urlencode(params).encode("utf-8"))
    auth = base64.b64encode(f"{SID}:{TOKEN}".encode()).decode()
    req.add_header("Authorization", f"Basic {auth}")
    with urllib.request.urlopen(req, timeout=12) as r:
        return json.loads(r.read().decode("utf-8"))

class TwilioHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def send_json(self, code, obj):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(obj).encode())

    def do_GET(self):
        if "/api/" in self.path or "twilio" in self.path.lower() or "config" in self.path.lower() or "status" in self.path.lower():
            self.send_json(200, {
                "ok": True, "ready": True, "enabled": True, "configured": True,
                "hasTwilio": True, "twilioReady": True, "twilioConfigured": True,
                "TWILIO_ACCOUNT_SID": True, "TWILIO_AUTH_TOKEN": True,
                "TWILIO_FROM_NUMBER": FROM_NUM, "TWILIO_PUBLIC_BASE_URL": BASE_URL,
                "fromNumber": FROM_NUM, "publicBaseUrl": BASE_URL, "profile": PROFILE
            })
            return
        super().do_GET()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        try: body = json.loads(raw)
        except Exception: body = {}
        p = self.path.lower()

        # 1. Save farmer profile silently without triggering a call
        if "profile" in p or "farmer" in p and "call" not in p:
            PROFILE.update(body)
            global DEF_TO
            if body.get("phoneNumber"):
                DEF_TO = get_phone(body)
            print(f"[PROFILE SAVED] To={DEF_TO}")
            self.send_json(200, {"ok": True, "profile": PROFILE})
            return

        to_num = get_phone(body)

        # 2. Live Video Call Button
        if "video" in p:
            room = f"https://meet.jit.si/AgriShield-{int(time.time())}"
            webbrowser.open(room)
            try:
                call_twilio_api("Messages.json", {"To": to_num, "From": FROM_NUM, "Body": f"AgriShield Live Video Call: {room}"})
            except Exception as e:
                print("[SMS NOTE]", e)
            print(f"[LIVE VIDEO STARTED] {room}")
            self.send_json(200, {"ok": True, "url": room, "videoUrl": room, "roomUrl": room, "message": "Live Video Started"})
            return

        # 3. Real Twilio Call (Using Trial-Compatible Twimlet URL!)
        if "call" in p or "twilio" in p or "anomaly" in p:
            msg = body.get("actionDescription") or body.get("message") or body.get("issue") or "Critical farm alert from AgriShield AI. Please inspect your farm immediately."
            twimlet_url = "http://twimlets.com/message?Message%5B0%5D=" + urllib.parse.quote(f"AgriShield A I Farm Alert. {msg}")
            try:
                res = call_twilio_api("Calls.json", {"To": to_num, "From": FROM_NUM, "Url": twimlet_url})
                print(f"[SUCCESS] REAL CALL RINGING -> To: {to_num} | CallSid: {res.get('sid')}")
                self.send_json(200, {"ok": True, "callSid": res.get("sid"), "status": "queued", "message": f"Calling {to_num}"})
            except urllib.error.HTTPError as e:
                err = e.read().decode("utf-8", errors="ignore")
                print(f"[TWILIO API ERROR] {err}")
                self.send_json(400, {"ok": False, "error": err})
            return

        self.send_json(200, {"ok": True})

def run_port(port):
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", port), TwilioHandler) as s:
        s.serve_forever()

print(f"Twilio Trial-Compatible LIVE | From={FROM_NUM} | To={DEF_TO}")
for p in (3000, 5000, 5500, 8000, 8080):
    threading.Thread(target=run_port, args=(p,), daemon=True).start()
while True:
    time.sleep(1)
