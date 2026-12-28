#!/bin/bash
set -euo pipefail

archive=caddy_2.11.9_linux_arm64.tar.gz
curl --fail --location --retry 5 "https://github.com/caddyserver/caddy/releases/download/v2.11.9/$archive" -o "/tmp/$archive"
echo "9e5e76d7888542924de2c25353ae87c5f77e2a22c5b1198633cae13688922282e05383d142599205c88d8d80eee5e967d291214d7abce4835329a191b20dd6e0  /tmp/$archive" | sha512sum -c -
tar -xzf "/tmp/$archive" -C /usr/local/bin caddy
rm "/tmp/$archive"
cat >/etc/systemd/system/caddy.service <<UNIT
[Unit]
After=network-online.target
Wants=network-online.target

[Service]
DynamicUser=true
StateDirectory=caddy
Environment=HOME=/var/lib/caddy
Environment=SITE=$SITE
Environment=FRONT_INGRESS=$APP_IP:8080
ExecStart=/usr/local/bin/caddy run --config /etc/Caddyfile --adapter caddyfile
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
NoNewPrivileges=true
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now caddy
