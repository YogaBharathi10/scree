# 🖥️ StreamRoom — WebRTC Screen Sharing App

Real-time screen sharing with Socket.IO signaling and WebRTC peer connections.
Works on desktop Chrome/Firefox/Edge and mobile Chrome (Android).

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Run (HTTP — local dev only)
```bash
node server.js
```
Open http://localhost:3000

---

## 🔒 HTTPS Setup (Required for Mobile + Production)

Screen capture (`getDisplayMedia`) and WebRTC require HTTPS on non-localhost.
Two options:

### Option A — Self-signed cert (LAN / dev)
```bash
npm install -g mkcert
mkcert -install
mkcert localhost 192.168.x.x  # your LAN IP
```
Then update `server.js` to use `https`:
```js
const fs = require('fs');
const https = require('https');
const server = https.createServer({
  key: fs.readFileSync('localhost+1-key.pem'),
  cert: fs.readFileSync('localhost+1.pem')
}, app);
```

### Option B — Deploy to Render / Railway / Fly.io (free HTTPS)
These platforms provide automatic HTTPS:
1. Push this repo to GitHub
2. Connect to Render.com → New Web Service → Node.js
3. Build: `npm install` | Start: `node server.js`
4. Done — you get `https://yourapp.onrender.com`

---

## 📱 Mobile Support Notes

- **Android Chrome**: Full screen share support via `getDisplayMedia`
- **iOS Safari**: Limited WebRTC support; screen share via ReplayKit only (not supported in web)
- **Viewing on mobile**: Works perfectly on all mobile browsers
- **Autoplay fix**: If video doesn't autoplay, a tap-to-play button appears automatically

---

## 🏗️ Architecture

```
Browser (Host)                    Server (Node.js)                Browser (Viewer)
     │                                   │                              │
     │── create-room ──────────────────► │                              │
     │◄─ { roomId } ──────────────────── │                              │
     │                                   │◄─────────── join-room ───────│
     │                                   │─── viewer-joined ───────────►│
     │◄─ viewer-joined ──────────────────│                              │
     │                                   │                              │
     │── sharing-started ───────────────►│                              │
     │                                   │── host-sharing-started ─────►│
     │◄─ host-sharing-started ───────────│                              │
     │                                   │◄──────────── (setup PC) ─────│
     │── offer ──────────────────────────────────────────────────────►  │
     │◄─ answer ─────────────────────────────────────────────────────── │
     │◄─► ice-candidate ─────────────────────────────────────────────►  │
     │                                                                   │
     │═══════════════════ Direct WebRTC P2P Stream ════════════════════►│
```

---

## 🛠 Tech Stack

| Layer       | Technology              |
|-------------|-------------------------|
| Backend     | Node.js + Express       |
| Signaling   | Socket.IO (WebSocket)   |
| Video/Audio | WebRTC (getDisplayMedia)|
| Frontend    | Vanilla JS + HTML/CSS   |
| STUN        | Google STUN servers     |

---

## ⚙️ Features

- ✅ Host creates room, gets shareable Room ID
- ✅ Viewers join with Room ID
- ✅ Host shares screen (video + optional audio)
- ✅ All viewers receive stream automatically
- ✅ Multi-viewer support (one host → many viewers)
- ✅ Mobile Chrome viewer support
- ✅ Autoplay fix for mobile browsers
- ✅ Stream status indicators
- ✅ Viewer count live update
- ✅ Room cleanup on disconnect
- ✅ Copy Room ID with one tap

---

## 🌐 TURN Server (for cross-network users)

If host and viewer are on different networks (not same LAN), you may need a TURN server.
Free options: [Metered.ca](https://www.metered.ca/tools/openrelay/) or [Twilio NTS](https://www.twilio.com/stun-turn).

Add to `ICE_SERVERS` in `public/index.html`:
```js
{ urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }
```
