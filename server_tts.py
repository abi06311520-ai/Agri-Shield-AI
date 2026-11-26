import http.server, socketserver, urllib.parse, asyncio, subprocess, threading, os, hashlib
try:
    import edge_tts
except ImportError:
    edge_tts = None

os.makedirs("tts_cache", exist_ok=True)

VOICES = {
    "Tamil": "ta-IN-ValluvarNeural",
    "English": "en-IN-PrabhatNeural",
    "Hindi": "hi-IN-MadhurNeural",
    "Telugu": "te-IN-MohanNeural",
    "Malayalam": "ml-IN-MidhunNeural"
}

async def get_neural_male_mp3(text, voice):
    if not edge_tts:
        raise RuntimeError("edge_tts missing")
    key = hashlib.md5(f"{voice}:{text}".encode("utf-8")).hexdigest()
    path = os.path.join("tts_cache", f"{key}.mp3")
    if os.path.exists(path) and os.path.getsize(path) > 500:
        with open(path, "rb") as f:
            return f.read()
    comm = edge_tts.Communicate(text, voice, pitch="-4Hz", rate="-3%")
    await comm.save(path)
    with open(path, "rb") as f:
        return f.read()

def speak_sapi_loud(text):
    def _run():
        safe = text.replace('"', ' ').replace("'", " ").replace("\n", " ")
        ps = (
            '$s = New-Object -ComObject SAPI.SpVoice; '
            '$s.Volume = 100; $s.Rate = -1; '
            'foreach ($v in $s.GetVoices()) { if ($v.GetDescription() -match "David|Ravi|Hemant|Mark|Male") { $s.Voice = $v; break } }; '
            f'$s.Speak("{safe}")'
        )
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=False)
    threading.Thread(target=_run, daemon=True).start()

class VoiceOnlyHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/tts":
            qs = urllib.parse.parse_qs(parsed.query)
            text = qs.get("text", ["AgriShield ready"])[0]
            lang = qs.get("lang", ["Tamil"])[0]
            eng = qs.get("eng", [text])[0]
            voice = VOICES.get(lang, "ta-IN-ValluvarNeural")
            try:
                loop = asyncio.new_event_loop()
                mp3 = loop.run_until_complete(asyncio.wait_for(get_neural_male_mp3(text, voice), timeout=3.5))
                loop.close()
                if mp3:
                    print(f"[BOLD MALE VOICE] {lang} ({voice})")
                    self.send_response(200)
                    self.send_header("Content-Type", "audio/mpeg")
                    self.send_header("Content-Length", str(len(mp3)))
                    self.send_header("Cache-Control", "no-store")
                    self.end_headers()
                    self.wfile.write(mp3)
                    return
            except Exception:
                pass

            print(f"[SAPI FALLBACK] {eng[:50]}")
            speak_sapi_loud(eng)
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", 5500), VoiceOnlyHandler) as httpd:
    print("AgriShield Voice-Only Bold Male Engine LIVE on http://localhost:5500")
    speak_sapi_loud("AgriShield voice engine is active.")
    httpd.serve_forever()
