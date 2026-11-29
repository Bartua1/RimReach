# Hermes Agent Setup Instructions — RimReach (`plyometrics-basket-trainer`)

The repository `plyometrics-basket-trainer` has already been cloned on this server. It is a **zero-dependency Node.js** web app (no `npm install` or build step required; uses Node 18+ built-in modules and persists data to `data/training-data.json`).

Please complete the following setup steps:

## 1. Check Prerequisites
- Locate the cloned `plyometrics-basket-trainer` directory.
- Verify Node.js 18+ is installed (`node -v`) and note the absolute binary path (`which node`).

## 2. Pick a Dedicated Available Port (Not `3000`)
- Check currently bound TCP ports (e.g., `ss -tlnp` or `lsof -iTCP -sTCP:LISTEN`).
- Choose a dedicated unused port **other than `3000`** (for example `3840`, or any free port in `3800–4999`).

## 3. Configure Tailscale Access
- Get this machine's Tailscale IPv4 address (`tailscale ip -4`) and MagicDNS hostname (`tailscale status --json` or `hostname`).
- Expose the app on your Tailscale network on the chosen port:
  - **Preferred:** Bind the Node.js server directly to the Tailscale IP (`HOST=<tailscale-ip> PORT=<chosen-port>`) so it is reachable only over Tailscale (not the public internet).
  - *(Alternative if preferred: bind `HOST=127.0.0.1 PORT=<chosen-port>` and expose it with `tailscale serve`.)*
- If a host firewall (`ufw`/`nftables`) is active, ensure traffic on the `tailscale0` interface to `<chosen-port>` is allowed.

## 4. Enable Auto-Start on Reboot (`systemd`)
Create `/etc/systemd/system/rimreach.service` (adjust `User`, `WorkingDirectory`, `ExecStart`, `HOST`, and `PORT` to match this server):

```ini
[Unit]
Description=RimReach Vertical Jump & Plyometrics Trainer
After=network-online.target tailscaled.service
Wants=network-online.target tailscaled.service

[Service]
Type=simple
User=<your-linux-user>
WorkingDirectory=/path/to/plyometrics-basket-trainer
Environment=HOST=<tailscale-ip>
Environment=PORT=<chosen-port>
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Then reload `systemd`, enable on boot, and start the service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rimreach.service
```

## 5. Verify & Report Back
1. Confirm the service is active and enabled:
   ```bash
   systemctl status rimreach.service --no-pager
   systemctl is-enabled rimreach.service
   ```
2. Verify the health endpoint responds `{"ok":true,...}`:
   ```bash
   curl -s http://<tailscale-ip>:<chosen-port>/api/health
   ```
3. Reply with:
   - The **exact Tailscale URL** (`http://<tailscale-ip>:<chosen-port>` and MagicDNS URL if enabled) so I can open it on my iPhone Safari and add it to my Home Screen.
   - Confirmation that `rimreach.service` is enabled to auto-start on reboot.
