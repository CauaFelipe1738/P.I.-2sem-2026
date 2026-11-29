#!/usr/bin/env bash
set -euo pipefail

# Bootstrap idempotente para instancia Amazon EC2 (Amazon Linux 2023)
# Prepara Docker, plugin Docker Compose, cliente PostgreSQL, systemd restart automatico e logrotate.

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Execute este script como root ou com sudo: sudo bash $0" >&2
  exit 1
fi

REPO_URL="${1:-https://github.com/CauaFelipe1738/P.I.-2sem-2026.git}"
REPO_BRANCH="${2:-develop}"
APP_BASE="/opt/edulytics"
REPO_DIR="${APP_BASE}/repo"
AWS_DIR="${REPO_DIR}/infra/aws"

echo "[1/6] Atualizando pacotes e instalando Docker, Git e cliente PostgreSQL..."
dnf -y update
dnf -y install docker git postgresql16 cronie || dnf -y install docker git postgresql15 cronie

echo "[2/6] Habilitando Docker e configurando plugin Compose..."
systemctl enable --now docker
systemctl enable --now crond || true

if ! docker compose version >/dev/null 2>&1; then
  mkdir -p /usr/local/lib/docker/cli-plugins
  ARCH="$(uname -m)"
  COMPOSE_VERSION="v2.30.3"
  curl -fsSL "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-linux-${ARCH}" \
    -o /usr/local/lib/docker/cli-plugins/docker-compose
  chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
fi

if id ec2-user >/dev/null 2>&1; then
  usermod -aG docker ec2-user || true
fi

echo "[3/6] Preparando diretorios de aplicacao e logs..."
mkdir -p "${APP_BASE}" /var/log/edulytics /var/www/certbot
chmod 750 /var/log/edulytics

if [[ -d "${REPO_DIR}/.git" ]]; then
  echo "[4/6] Atualizando repositorio existente em ${REPO_DIR}..."
  git -C "${REPO_DIR}" fetch origin "${REPO_BRANCH}"
  git -C "${REPO_DIR}" checkout "${REPO_BRANCH}"
  git -C "${REPO_DIR}" pull --ff-only origin "${REPO_BRANCH}"
else
  echo "[4/6] Clonando repositorio ${REPO_URL} (branch ${REPO_BRANCH})..."
  git clone --branch "${REPO_BRANCH}" --single-branch "${REPO_URL}" "${REPO_DIR}"
fi

mkdir -p "${REPO_DIR}/dist"
if id ec2-user >/dev/null 2>&1; then
  chown -R ec2-user:ec2-user "${APP_BASE}"
fi

echo "[5/6] Configurando servico systemd com restart automatico (edulytics.service)..."
cat <<EOF >/etc/systemd/system/edulytics.service
[Unit]
Description=EDULYTICS Backend + Nginx Reverse Proxy (Docker Compose)
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=${AWS_DIR}
ExecStart=/usr/bin/docker compose -f ${AWS_DIR}/docker-compose.ec2.yml up -d --build
ExecStop=/usr/bin/docker compose -f ${AWS_DIR}/docker-compose.ec2.yml down
ExecReload=/usr/bin/docker compose -f ${AWS_DIR}/docker-compose.ec2.yml up -d --build
TimeoutStartSec=600
Restart=on-failure
RestartSec=15

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable edulytics.service

echo "[6/6] Configurando retencao e rotacao de logs (/etc/logrotate.d/edulytics)..."
cat <<'EOF' >/etc/logrotate.d/edulytics
/var/log/edulytics/*.log {
  daily
  rotate 14
  compress
  delaycompress
  missingok
  notifempty
  create 0640 root root
}
EOF

echo "Bootstrap concluido!"
echo "Proximos passos:"
echo "  1. Copie ${AWS_DIR}/.env.ec2.example para ${AWS_DIR}/.env e preencha os segredos (chmod 600 ${AWS_DIR}/.env)."
echo "  2. Emita o certificado TLS (ver docs/GUIA_DEPLOY_AWS.md)."
echo "  3. Inicie o servico: sudo systemctl start edulytics.service"
