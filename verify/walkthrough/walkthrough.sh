#!/usr/bin/env bash
# =============================================================================
# verify/walkthrough/walkthrough.sh — a local model follows the guides, in a sandbox, on video
# =============================================================================
#   verify/walkthrough/walkthrough.sh                  one demo: every task in order, one video
#   verify/walkthrough/walkthrough.sh --measure 3      each task 3 times with its guide, with none and with a wrong one
#   … --tasks first-page,review  --actor qwen3-vl:8b-instruct  --eyes ''  --given guide,none
#
# The sandbox is one Podman pod with no network: the platform, the model server and the browser reach each other and
# nothing else. No credential, no home directory and no variable of the caller goes in; the model files are read-only.
# Building the two images needs a network; the run does not have one.
#
#   MODELS   the folder Ollama keeps its models in (default: $OLLAMA_MODELS, else ~/.ollama/models)
#   OUT      where the result goes (default: verify/walkthrough/out/<time>, which git ignores)
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/../.."
MODELS=${MODELS:-${OLLAMA_MODELS:-$HOME/.ollama/models}}
OUT=${OUT:-$PWD/verify/walkthrough/out/$(date +%Y%m%d-%H%M%S)}
OLLAMA_IMAGE=${OLLAMA_IMAGE:-docker.io/ollama/ollama:$([ -e /dev/kfd ] && echo rocm || echo latest)}
POD=zer0-walkthrough-$$
[ -d "$MODELS/manifests" ] || { echo "no Ollama models in $MODELS: set MODELS" >&2; exit 2; }

commit=$(git rev-parse --short HEAD)$(git diff --quiet HEAD -- content web schemas verify || echo '+changes')
echo "building the platform and the browser images ($commit)"
podman build -q -f content/Dockerfile --ignorefile content/Dockerfile.dockerignore -t localhost/zer0-walkthrough-platform . >/dev/null
podman build -q -t localhost/zer0-walkthrough-browser verify/walkthrough >/dev/null

gpu=()
if [ -e /dev/kfd ]; then gpu=(--device /dev/kfd --device /dev/dri); elif [ -e /dev/nvidia0 ]; then gpu=(--device nvidia.com/gpu=all); fi
locked=(--cap-drop all --security-opt no-new-privileges --security-opt label=disable)

mkdir -p "$OUT"
state=$(mktemp -d); chmod 777 "$state" # the platform runs as another user
cleanup() { podman pod rm -f -t 0 "$POD" >/dev/null 2>&1 || true; rm -rf "$state"; }
trap cleanup EXIT
podman pod create --name "$POD" --network none --shm-size 1g >/dev/null

podman run -d --pod "$POD" --name "$POD-model" "${locked[@]}" "${gpu[@]}" -v "$MODELS:/models:ro" \
  -e OLLAMA_MODELS=/models -e OLLAMA_NOPRUNE=1 -e OLLAMA_HOST=127.0.0.1:11434 -e OLLAMA_NUM_PARALLEL=1 \
  -e OLLAMA_MAX_LOADED_MODELS=1 -e OLLAMA_FLASH_ATTENTION=1 -e OLLAMA_KV_CACHE_TYPE=q8_0 "$OLLAMA_IMAGE" >/dev/null

# The platform as verify/verify.yml runs it: SQLite, the demo seed, and AI answers replayed from verify/recordings/.
podman run -d --pod "$POD" --name "$POD-platform" "${locked[@]}" -v "$state:/state" -v "$PWD/verify:/verify:ro" \
  -e DJANGO_SETTINGS_MODULE=config.settings.development -e DATABASE_URL=sqlite:////state/demo.sqlite3 \
  localhost/zer0-walkthrough-platform sh -c '
    umask 000 && python manage.py migrate --noinput -v0 && python manage.py seed_demo &&
    CELERY_TASK_ALWAYS_EAGER=true AI_DEFAULT_PROVIDER=recorded LLM_RECORDINGS_DIR=/verify/recordings \
    ZER0_HUB_CHECKOUT=/verify/fixtures/hub exec python manage.py runserver 127.0.0.1:8000 --noreload' >/dev/null

echo "waiting for the platform"
for i in $(seq 90); do
  podman exec "$POD-platform" curl -sf -o /dev/null http://127.0.0.1:8000/healthz 2>/dev/null && break
  [ "$i" = 90 ] && { podman logs "$POD-platform" 2>&1 | tail -20 >&2; exit 1; }
  sleep 1
done

podman run --rm --pod "$POD" --name "$POD-browser" "${locked[@]}" --read-only --tmpfs /tmp \
  -v "$PWD/verify/walkthrough:/node/walkthrough:ro" -v "$PWD/web/packages/ui/guides:/guides:ro" \
  -v "$state:/state" -v "$OUT:/out" -e HOME=/tmp -e COMMIT="$commit" \
  localhost/zer0-walkthrough-browser node walkthrough/run.mjs "$@"
echo "open $OUT/index.html"
