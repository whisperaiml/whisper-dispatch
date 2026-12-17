#!/usr/bin/env bash
# Update only the dedicated WSL relay. The current relay serves calls during the build.
set -eo pipefail
project=/mnt/e/codex/aivoice-hackathon
repo=https://github.com/whisperaiml/whisper-dispatch.git
cd "$project"
mkdir -p .data
exec 9>.data/voice-release.lock
flock -n 9 || { echo "Another relay build is in progress"; exit 1; }
exec > >(tee .data/voice-release.log) 2>&1
tmux has-session -t '=whisper-voice'
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  . "$HOME/.nvm/nvm.sh"
  nvm use 22
fi
node -e 'if (process.versions.node.split(".")[0] !== "22") process.exit(1)'
release=$(mktemp -d "$project/.data/voice-release.XXXXXX")
git clone --quiet --depth 1 "$repo" "$release"
cd "$release"
npm ci --no-audit --no-fund
npm run check
npm test
export GPU_BASE_URL=http://127.0.0.1:11439/v1 GPU_MODEL=qwen3:4b-instruct
node server/preload.mjs
revision=$(git rev-parse --short HEAD)
if [[ -d "$project/.git" ]] && [[ "$(git -C "$project" branch --show-current)" == main ]] && [[ -z "$(git -C "$project" status --porcelain --untracked-files=no)" ]]; then
  git -C "$project" fetch --quiet "$repo" main
  git -C "$project" merge --ff-only FETCH_HEAD
fi
printf -v restart 'cd %q && export PATH=%q PUBLIC_ORIGIN=https://whisper-dispatch.vercel.app GPU_BASE_URL=%q GPU_MODEL=%q && exec npm run voice >> %q 2>&1' "$release" "$PATH" "$GPU_BASE_URL" "$GPU_MODEL" "$project/.data/voice.log"
tmux respawn-pane -k -t whisper-voice:0.0 "$restart"
for _ in {1..15}; do
  if curl -fsS --max-time 2 http://127.0.0.1:8787/health | grep -q '"trucking"'; then
    echo "Trucking relay ready at $revision"
    exit 0
  fi
  sleep 1
done
echo "Check .data/voice.log for the relay startup result."
exit 1
