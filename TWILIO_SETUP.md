
# AgriShield AI – Twilio setup

This feature keeps the existing dashboard layout and adds farmer profile setup, five-language dashboard text, automatic anomaly calling, confirmation handling, and live guidance actions.

## 1. Configure Twilio

Do not put the Auth Token in `index.html`, Java files, Git, or a public message. The backend launcher prompts for it without echoing it or saving it to a file.

`TWILIO_FROM_NUMBER` must be a voice-enabled Twilio number in E.164 format. The farmer phone number saved from the dashboard is the destination number. Trial accounts generally require the destination number to be verified in Twilio first.

`TWILIO_PUBLIC_BASE_URL` must be a temporary public HTTPS tunnel forwarding to local port `8080`. Do not append `/api/farm`; the code adds the callback paths itself. This is a demo setup; secure Twilio callback endpoints with request-signature validation before production use.

## 2. Start an HTTPS tunnel

Install Cloudflare Tunnel if `cloudflared` is not available, then run this in a PowerShell terminal:

```powershell
cloudflared tunnel --url http://localhost:8080
```

Keep the terminal open and copy its temporary `https://...trycloudflare.com` URL. This exposes the local backend to the internet; use it only for a demo and stop the tunnel when finished. The backend callback endpoints do not yet have Twilio signature validation.

## 3. Start the Java backend

Stop any existing backend on port `8080`. In a second PowerShell terminal, from `AgriShield-AI-single-primary`, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-twilio-backend.ps1
```

The script uses the installed JDK 25, prompts for the Twilio Account SID, hidden Auth Token, voice-enabled Twilio number, and HTTPS tunnel URL, then starts the existing backend JAR. It does not place a call by itself. A Twilio trial account may require verifying the destination number first.

## 4. Start the frontend

Open `Python AI/index.html` through the existing local frontend server. The page still uses the existing visual dashboard. On first load, the profile setup dialog collects username, farmer name, primary phone, preferred language, optional profile picture, and optional password change. This demo stores the profile in browser storage; it is not an authenticated user login.

The supported interface languages are Tamil, English, Hindi, Telugu, and Malayalam. The saved profile language controls the Twilio call voice and localized spoken alert.

## 5. Test the complete workflow

1. Save a farmer profile with the destination number in E.164 format, for example `+919876543210`. The profile remains saved in this browser and is synced to the backend for calling.
2. Click the dashboard's `Farmer Call` button, or run `Run Live Simulation` and wait for its farmer-interaction step.
3. Opening the contact panel starts the configured Twilio call automatically. Twilio calls the saved primary number and speaks the selected-language prompt.
4. The farmer can say the localized affirmative response or press `1`. A negative answer or `2` cancels the action.
5. On approval, the backend executes the existing safe action by switching irrigation to safe mode, marks the call complete, and returns a localized completion message.
6. The dashboard polls the result and enables the live guidance button. The current demo opens the shared Jitsi room URL; both the operator and farmer must join the same room to see the live guidance.

The call callback endpoints are:

```text
GET  /api/farm/twilio/voice?contextId=...
POST /api/farm/twilio/gather?contextId=...
GET  /api/farm/twilio/status?contextId=...
```

These endpoints are intended for Twilio's server-to-server callbacks and therefore require the public HTTPS base URL during real calls.

## 5. What is demo-only

Farmer profile setup is stored in this browser's local storage and synced to the Java backend. Backend state resets when the Java process restarts; the browser resyncs the profile when the page loads. This demo does not authenticate accounts, and its optional password field is not used for sign-in. The profile picture is stored as a browser data URL. For production, use a database, object storage, real authentication, server-side password hashing, and access control.

The live guidance button currently opens a shared Jitsi room. It does not automatically place a video call to the farmer’s phone; the farmer must receive and open the same room link. A production video call would require a dedicated WebRTC/Twilio Video room and a way to deliver the room link to the farmer.
