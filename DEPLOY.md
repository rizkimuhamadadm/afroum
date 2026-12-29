# Deploy (Linux VPS)
1. Install Node 22.13+ and Caddy. Copy the project to /opt/forum, run `npm install --omit=dev`.
2. `cp .env.example .env`; set BASE_URL=https://your.domain, NODE_ENV=production, TRUST_PROXY=1 and SMTP.
3. /etc/systemd/system/forum.service:

       [Service]
       WorkingDirectory=/opt/forum
       ExecStart=/usr/bin/npm start
       Restart=always
       User=forum
       [Install]
       WantedBy=multi-user.target

   `useradd -r forum && chown -R forum /opt/forum && systemctl enable --now forum`
4. /etc/caddy/Caddyfile (HTTPS is automatic), then `systemctl reload caddy`:

       your.domain {
           reverse_proxy localhost:3000
       }

5. Block port 3000 in the firewall. Register, then `node server.js make-founder YourName`, and turn on 2FA.
6. Copy backups/ and uploads/ to another machine regularly.
