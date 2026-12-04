#!/bin/bash
set -Eeuo pipefail
PATH=/usr/sbin:/usr/bin:/sbin:/bin
export PATH
umask 077
unset BASH_ENV ENV CDPATH

readonly SRC=/home/codex/.codex/worktrees/ata-audio-planning/kos-cms/ops/publicacao-atas-20261204
readonly STATE=/var/lib/kos-cms-atas-20261204
readonly PREVIOUS=/var/lib/kos-cms-atas-audio-release-corrigido-20261203
readonly RULE=/etc/sudoers.d/kos-cms-atas-20261204
readonly EXECUTOR_SHA=1c7461dee523edb4aec22905a63bbc2a722f0596c0c4b0d7279760f8d9a546a7
readonly PROBE_SHA=9d5fbc2296bcb14f5d95524c97b3900e421237c49e96bdc500bf5100d55ab3e6
readonly NORMALIZER_SHA=495cee78658b9d39a4c71158e8b7366dec928df924bf45a2f98ae7198395151c
readonly LIB_SHA=b1131a9c47971a1fcb97cdb858dd6f8aca669383019d6e2c41ea47f507346717
readonly COMPOSE_SHA=c57ab918abd5b05ca7e7d0f275875dd1330a695074f309dc9eab1b49efafcd4b
readonly AUDITOR_SHA=241ecf1d660dac518e24c6c6568c60d58cc5d49d9d30a521baf92b88507fe0e2
[[ $(id -u) -eq 0 && $(hostname -s) == srv1895964 ]] || { echo 'Requer root em srv1895964.' >&2; exit 1; }
[[ ! -e "$STATE" && ! -L "$STATE" && ! -e "$RULE" && ! -L "$RULE" ]] || { echo 'Instalação existente; nada será sobrescrito.' >&2; exit 1; }
for action in analisar preparar publicar estado reverter; do
  target="/usr/local/sbin/kos-cms-atas-${action}-20261204"
  [[ ! -e "$target" && ! -L "$target" ]] || { echo 'Comando já existe; nada será sobrescrito.' >&2; exit 1; }
done
command -v visudo >/dev/null
check() {
  local value
  value=$(sha256sum "$1")
  [[ ${value%% *} == "$2" ]] || { echo 'Arquivo diverge do pacote revisado.' >&2; exit 1; }
}
check /usr/local/sbin/kos-cms-auditoria-atas-20261203 "$AUDITOR_SHA"
created=0
success=0
installed=()
rule_tmp=$(mktemp /etc/sudoers.d/.kos-atas-XXXXXXXX)
cleanup() {
  rm -f -- "$rule_tmp"
  if [[ $success -eq 0 ]]; then
    for path in "${installed[@]}"; do rm -f -- "$path"; done
    if [[ $created -eq 1 ]]; then
      rm -f -- "$STATE/library.py" "$STATE/compose-hash" "$STATE/painel.tsx" "$STATE/pagina.tsx" "$STATE/executor.py" "$STATE/probe.js" "$STATE/artifact-normalization.js" "$STATE/package.json"
      rmdir -- "$STATE" 2>/dev/null || true
    fi
  fi
}
trap cleanup EXIT
mkdir -m 0700 -- "$STATE"
created=1
chown root:root "$STATE"
install -o root -g root -m 0600 -- /usr/local/sbin/kos-cms-publicar-atas-corrigido-20261203 "$STATE/library.py"
install -o root -g root -m 0700 -- "$PREVIOUS/compose-hash" "$STATE/compose-hash"
install -o root -g root -m 0600 -- "$PREVIOUS/painel.tsx" "$STATE/painel.tsx"
install -o root -g root -m 0600 -- "$PREVIOUS/pagina.tsx" "$STATE/pagina.tsx"
install -o root -g root -m 0600 -- "$SRC/executor.py" "$STATE/executor.py"
install -o root -g root -m 0600 -- "$SRC/probe.js" "$STATE/probe.js"
install -o root -g root -m 0600 -- "$SRC/artifact-normalization.js" "$STATE/artifact-normalization.js"
check "$STATE/library.py" "$LIB_SHA"
check "$STATE/compose-hash" "$COMPOSE_SHA"
check "$STATE/painel.tsx" 1b237fec78c87244fa69bcae3b6fd60701d4c53bbbd689ef9ce1ce83589b33c3
check "$STATE/pagina.tsx" 7a420d28e2d7ed040a81efdcc5288107deee80dd876f32b7a4dcd742efa18183
check "$STATE/executor.py" "$EXECUTOR_SHA"
check "$STATE/probe.js" "$PROBE_SHA"
check "$STATE/artifact-normalization.js" "$NORMALIZER_SHA"
/usr/bin/python3 -I - "$STATE" "$EXECUTOR_SHA" "$PROBE_SHA" "$NORMALIZER_SHA" <<'PY'
import json, pathlib, sys
target = pathlib.Path(sys.argv[1]) / 'package.json'
target.write_text(json.dumps({'code': {'executor.py': sys.argv[2], 'probe.js': sys.argv[3], 'artifact-normalization.js':sys.argv[4]}}, sort_keys=True) + '\n')
target.chmod(0o600)
PY
for action in analisar preparar publicar estado reverter; do
  target="/usr/local/sbin/kos-cms-atas-${action}-20261204"
  install -o root -g root -m 0700 -- "$STATE/executor.py" "$target"
  installed+=("$target")
  printf 'codex ALL=(root) NOPASSWD: %s ""\n' "$target" >> "$rule_tmp"
done
chown root:root "$rule_tmp"
chmod 0440 "$rule_tmp"
visudo -cf "$rule_tmp" >/dev/null
mv -T -- "$rule_tmp" "$RULE"
success=1
printf '%s\n' 'pacote_administrativo_atas_instalado'
