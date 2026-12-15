#!/usr/bin/env bash
set -Eeuo pipefail

REPO_RAW="https://cdn.jsdelivr.net/gh/Sergey-Loboda87/zapis-naresnichki@master"
TARBALL_URL="${TARBALL_URL:-$REPO_RAW/deploy/foxlashes-release.tar.gz}"
APP_DIR="/opt/foxlashes"
SERVER_IP="${SERVER_IP:-45.95.232.246}"
CLIENT_DOMAIN="${CLIENT_DOMAIN:-zapis.${SERVER_IP//./-}.sslip.io}"
MASTER_DOMAIN="${MASTER_DOMAIN:-master.${SERVER_IP//./-}.sslip.io}"
DB_NAME="zapis_naresnichki"
DB_USER="zapis"

exec > >(tee -a /root/foxlashes-install.log) 2>&1
echo "=== FOX_LASHES install $(date -Is) ==="
trap 'echo "FAILED at line $LINENO"; exit 1' ERR

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "=== Package installation ==="
apt-get update
apt-get install -y curl ca-certificates xz-utils postgresql postgresql-contrib caddy ufw fail2ban

echo "=== Swap ==="
if [ "$(free -m | awk '/^Mem:/{print $2}')" -lt 1800 ] && ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=1024
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi
free -m | head -3

echo "=== Node.js 22 ==="
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
fi

if [ "$NODE_MAJOR" -lt 20 ]; then
  NODE_FILE="$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | awk '/linux-x64.tar.xz/{print $2; exit}')"
  if [ -z "$NODE_FILE" ]; then
    echo "Could not resolve Node.js 22 tarball"
    exit 1
  fi
  curl -fsSL "https://nodejs.org/dist/latest-v22.x/${NODE_FILE}" -o /tmp/node.tar.xz
  tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node.tar.xz
  hash -r
fi
node -v
npm -v

echo "=== PostgreSQL ==="
DB_PASS="$(openssl rand -hex 16)"
sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
DO \$\$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';
  ELSE
    CREATE ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SQL

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
fi
sudo -u postgres psql -d "$DB_NAME" -c 'CREATE EXTENSION IF NOT EXISTS btree_gist;'

DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}?schema=public"

echo "=== Application files ==="
id -u foxlashes >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin foxlashes

curl -fsSL "$TARBALL_URL" -o /tmp/foxlashes-release.tar.gz
rm -rf /tmp/foxlashes-release
mkdir -p /tmp/foxlashes-release
tar -xzf /tmp/foxlashes-release.tar.gz -C /tmp/foxlashes-release

systemctl stop foxlashes-api 2>/dev/null || true
rm -rf "${APP_DIR}/client" "${APP_DIR}/master" "${APP_DIR}/server"
mkdir -p "$APP_DIR"
cp -a /tmp/foxlashes-release/foxlashes/client "$APP_DIR/client"
cp -a /tmp/foxlashes-release/foxlashes/master "$APP_DIR/master"
cp -a /tmp/foxlashes-release/foxlashes/server "$APP_DIR/server"
SEED_SQL="/tmp/foxlashes-release/foxlashes/seed.sql"

echo "=== Server dependencies ==="
cd "${APP_DIR}/server"
npm ci --omit=dev --no-audit --no-fund

echo "=== Database migrations ==="
for migration in $(find prisma/migrations -name migration.sql | sort); do
  echo "Applying ${migration}"
  psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -f "$migration"
done
psql "${DATABASE_URL%%\?*}" -v ON_ERROR_STOP=1 -f "$SEED_SQL"

echo "=== Environment ==="
JWT_SECRET="$(openssl rand -hex 48)"
VAPID_KEYS="$(node -e "const wp=require('web-push'); const k=wp.generateVAPIDKeys(); console.log(k.publicKey + ' ' + k.privateKey)")"
VAPID_PUBLIC="${VAPID_KEYS%% *}"
VAPID_PRIVATE="${VAPID_KEYS#* }"

cat >"${APP_DIR}/server/.env" <<ENV
DATABASE_URL=${DATABASE_URL}
PORT=3001
HOST=127.0.0.1
JWT_SECRET=${JWT_SECRET}
VAPID_PUBLIC_KEY=${VAPID_PUBLIC}
VAPID_PRIVATE_KEY=${VAPID_PRIVATE}
VAPID_SUBJECT=mailto:admin@foxlashes.local
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
REMINDER_TIME=09:00
REMINDER_TIMEZONE=Asia/Vladivostok
ENV

cat >/root/foxlashes-credentials.txt <<CREDS
Database: ${DB_NAME}
Database user: ${DB_USER}
Database password: ${DB_PASS}
App directory: ${APP_DIR}
Env file: ${APP_DIR}/server/.env
Client URL: https://${CLIENT_DOMAIN}
Master setup: https://${MASTER_DOMAIN}/master/setup
CREDS
chmod 600 /root/foxlashes-credentials.txt

chown -R foxlashes:foxlashes "$APP_DIR"
chmod 600 "${APP_DIR}/server/.env"
chmod 755 "$APP_DIR" "${APP_DIR}/client" "${APP_DIR}/master"

echo "=== API service ==="
NODE_BIN="$(command -v node)"
cat >/etc/systemd/system/foxlashes-api.service <<UNIT
[Unit]
Description=FOX_LASHES API
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=foxlashes
Group=foxlashes
WorkingDirectory=${APP_DIR}/server
EnvironmentFile=${APP_DIR}/server/.env
ExecStart=${NODE_BIN} dist/index.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now foxlashes-api
sleep 2
systemctl --no-pager --full status foxlashes-api | head -20
curl -fsS http://127.0.0.1:3001/api/services >/dev/null
echo "API is up"

echo "=== Caddy ==="
cat >/etc/caddy/Caddyfile <<CADDY
${CLIENT_DOMAIN} {
  encode zstd gzip
  root * ${APP_DIR}/client
  @nocache not path /assets/*
  header @nocache Cache-Control "no-cache"
  @api path /api/*
  handle @api {
    reverse_proxy 127.0.0.1:3001
  }
  handle {
    try_files {path} /index.html
    file_server
  }
}

${MASTER_DOMAIN} {
  encode zstd gzip
  root * ${APP_DIR}/master
  @nocache not path /assets/*
  header @nocache Cache-Control "no-cache"
  @api path /api/*
  handle @api {
    reverse_proxy 127.0.0.1:3001
  }
  handle {
    try_files {path} /index.html
    file_server
  }
}
CADDY

caddy validate --config /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl restart caddy

echo "=== Firewall and fail2ban ==="
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

cat >/etc/fail2ban/jail.d/sshd.local <<JAIL
[sshd]
enabled = true
backend = systemd
port = ssh
maxretry = 5
findtime = 10m
bantime = 1h
bantime.increment = true
ignoreip = 127.0.0.1/8 ::1
JAIL

systemctl enable --now fail2ban
systemctl restart fail2ban

echo "=== Done ==="
echo "Client: https://${CLIENT_DOMAIN}"
echo "Master setup: https://${MASTER_DOMAIN}/master/setup"
echo "Credentials: /root/foxlashes-credentials.txt"
echo "Install log: /root/foxlashes-install.log"
