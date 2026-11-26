# Single primary-number automatic call update

This version keeps the existing dashboard layout and changes only the requested calling flow.

The profile form now uses one primary farmer phone number. Alternate contact fields and the alternate call action were removed from the frontend. Backend profile validation now requires only username, farmer name, primary phone number, and preferred language; the alternate fields are optional for compatibility.

When the fake anomaly simulation reaches the farmer-interaction step, the contact modal opens and automatically calls `startAutomaticTwilioCall()` after a short delay. The call uses the saved primary farmer phone and the selected language. The primary `tel:` fallback button and live-video button remain available.

## Run order

Keep the Java backend, Cloudflare tunnel, Live Server, and the workspace-root `server_tts.py` voice server running. The dashboard requests neural voice audio from `http://127.0.0.1:5500/tts`; using the IPv4 address avoids a 404 from Live Server when `localhost` resolves to its IPv6 listener. Set the Twilio environment variables in the same PowerShell session that starts the Java backend. `TWILIO_FROM_NUMBER` must be the Voice-enabled Twilio number, not the farmer's destination number.

The voice server uses Gemini 3.8 Flash TTS when `GEMINI_API_KEY` is present in its environment, with language-specific Indian pronunciation guidance for Tamil, English, Hindi, Telugu, and Malayalam. Without a Gemini key it keeps using the existing Edge TTS voices. Gemini keys must stay server-side; never put one in frontend code or a tracked file. Revoke any key shared in chat and create a replacement before using Gemini.

Start the voice server from the workspace root in PowerShell, entering the replacement key only into the hidden prompt:

```powershell
$secureKey = Read-Host "Gemini API key" -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new("", $secureKey).Password
python .\server_tts.py
```

After stopping the server with Ctrl+C, clear the key from that PowerShell session:

```powershell
Remove-Item Env:GEMINI_API_KEY
```

## Live simulation camera

Click **Run Live Simulation** and allow the browser to use the webcam. The dashboard opens a local preview in the simulation card; point the camera at the artificial grass. The video stays in the browser and is not uploaded or recorded. Click **Stop camera** to release the webcam. This preview does not identify or classify turf; the sensor-attack scenario remains a simulation.

After saving the profile, run the fake anomaly simulation. The automatic Twilio call starts when the anomaly flow reaches Farmer Interaction.

The frontend JavaScript syntax and Java Maven build were validated after the change.
