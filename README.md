# RimReach — Vertical Jump & Plyometrics Trainer

A lightweight, light-themed, mobile-first Node.js web app built for a 6'4" casual basketball player to follow a progressive 12-week vertical jump plan, time workouts and individual exercises, watch form tutorials, and detect undertraining or overtraining before jumper's knee sets in.

Zero external npm dependencies — runs out of the box on any Node.js 18+ machine (Mac, Linux home server, Raspberry Pi).

## Quick Start (Local Dev)

```bash
npm start
```

Open **http://127.0.0.1:3000** in your browser.

## Hosting Permanently on Your Server over Tailscale

1. Copy this folder to your server.
2. Start the server bound to all interfaces (or your server's Tailscale IP):

```bash
HOST=0.0.0.0 PORT=3000 node server.js
```

3. On your iPhone (connected to your Tailscale tailnet), open Safari and go to:

```
http://<your-server-tailscale-name-or-ip>:3000
```

4. Tap **Share → Add to Home Screen** in Safari for a full-screen app experience with safe-area padding and thumb-friendly navigation.

### Optional: Run Permanently with `systemd` (Linux)

Create `/etc/systemd/system/rimreach.service`:

```ini
[Unit]
Description=RimReach Vertical Jump Trainer
After=network.target

[Service]
Type=simple
WorkingDirectory=/path/to/plyometrics-basket-trainer
Environment=HOST=0.0.0.0
Environment=PORT=3000
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Then enable and start it:

```bash
sudo systemctl enable --now rimreach
```

All training logs, custom exercise links, and jump measurements are persisted atomically to `data/training-data.json`.
