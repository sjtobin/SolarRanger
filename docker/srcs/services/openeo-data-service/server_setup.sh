#!/usr/bin/env bash
set -euo pipefail

echo "[1/8] Update OS"
sudo apt update
sudo apt -y upgrade

echo "[2/8] Install basic tools"
sudo apt install -y \
  ca-certificates curl gnupg lsb-release \
  git make build-essential \
  unzip jq htop \
  openssh-server

echo "[3/8] Enable SSH"
sudo systemctl enable --now ssh

echo "[4/8] Install Docker Engine (official repo, NOT snap)"
# Remove older distro docker packages if present
sudo apt remove -y docker docker-engine docker.io containerd runc || true

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

echo "[5/8] Allow current user to run docker without sudo"
sudo usermod -aG docker "$USER"

echo "[6/8] Recommended: enable BuildKit by default"
mkdir -p ~/.config/docker
cat > ~/.config/docker/config.json <<'JSON'
{
  "features": { "buildkit": true }
}
JSON

echo "[7/8] (Optional) Kernel tweaks for container workloads (safe defaults)"
# These are conservative; you can skip if you prefer.
sudo tee /etc/sysctl.d/99-docker-tuning.conf >/dev/null <<'CONF'
fs.inotify.max_user_watches=524288
fs.inotify.max_user_instances=1024
CONF
sudo sysctl --system >/dev/null || true

echo "[8/8] Done."
echo
echo "IMPORTANT:"
echo "- You must log out/in (or reboot) for docker group membership to take effect."
echo "- Then test: docker run hello-world"
echo
echo "Your VM IP can be checked with: hostname -I"
