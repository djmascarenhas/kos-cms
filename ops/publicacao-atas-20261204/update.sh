#!/bin/bash
set -Eeuo pipefail
PATH=/usr/sbin:/usr/bin:/sbin:/bin
export PATH
umask 077
unset BASH_ENV ENV CDPATH
exec /usr/bin/python3 -I - <<'PY'
import fcntl,hashlib,json,os
from pathlib import Path
import shutil,socket,stat,tempfile

SOURCE=Path('/home/codex/.codex/worktrees/ata-audio-planning/kos-cms/ops/publicacao-atas-20261204')
STATE=Path('/var/lib/kos-cms-atas-20261204')
OLD={'executor.py':'a3ac75263d685f1a0776087e21a5973e808ae1d75339f24c0272a87ee7f73eac',
     'probe.js':'8b7d3b6e25c93e292622081dd7a57074ca875cf325ee1c4976c1885049ccb508'}
NEW={'executor.py':'1c7461dee523edb4aec22905a63bbc2a722f0596c0c4b0d7279760f8d9a546a7','probe.js':'9d5fbc2296bcb14f5d95524c97b3900e421237c49e96bdc500bf5100d55ab3e6','artifact-normalization.js':'495cee78658b9d39a4c71158e8b7366dec928df924bf45a2f98ae7198395151c'}
COMMANDS=[Path('/usr/local/sbin/kos-cms-atas-'+name+'-20261204') for name in ('analisar','preparar','publicar','estado','reverter')]

def sha(path):
    if path.is_symlink() or not path.is_file(): raise RuntimeError('Arquivo ausente ou simbólico.')
    return hashlib.sha256(path.read_bytes()).hexdigest()

def atomic(target,data,mode):
    fd,name=tempfile.mkstemp(prefix='.atualizar-',dir=target.parent)
    try:
        os.fchmod(fd,mode)
        with os.fdopen(fd,'wb') as stream: stream.write(data)
        os.replace(name,target)
    finally:
        if os.path.exists(name): os.unlink(name)

def main():
    if os.geteuid()!=0 or socket.gethostname().split('.')[0]!='srv1895964':
        raise RuntimeError('Execute como root no host correto.')
    if STATE.is_symlink() or STATE.stat().st_uid!=0 or STATE.stat().st_mode & 0o077:
        raise RuntimeError('Estado administrativo inválido.')
    with (STATE/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        package=json.loads((STATE/'package.json').read_text())
        if package.get('code')==NEW and all(sha(STATE/name)==value for name,value in NEW.items()) and all(sha(p)==NEW['executor.py'] for p in COMMANDS):
            print('atualizacao_comparacao_instalada');return
        if package.get('code')!=OLD or any(sha(STATE/name)!=value for name,value in OLD.items()) or any(sha(p)!=OLD['executor.py'] for p in COMMANDS):
            raise RuntimeError('Versão instalada diverge da revisão esperada; nada foi alterado.')
        helper=STATE/'artifact-normalization.js'
        if helper.exists() or helper.is_symlink(): raise RuntimeError('Arquivo adicional já existe; preservar e revisar.')
        staging=Path(tempfile.mkdtemp(prefix='update-',dir=STATE))
        for name,value in NEW.items():
            shutil.copyfile(SOURCE/name,staging/name)
            (staging/name).chmod(0o600)
            if sha(staging/name)!=value: raise RuntimeError('Pacote de atualização diverge dos hashes revisados.')
        targets=[STATE/'executor.py',STATE/'probe.js',STATE/'package.json',*COMMANDS]
        backups={p:(p.read_bytes(),stat.S_IMODE(p.stat().st_mode)) for p in targets}
        for i,(p,(data,mode)) in enumerate(backups.items()): (staging/('backup-'+str(i))).write_bytes(data)
        try:
            for name in NEW: atomic(STATE/name,(staging/name).read_bytes(),0o600)
            for command in COMMANDS: atomic(command,(staging/'executor.py').read_bytes(),0o700)
            package['code']=NEW
            atomic(STATE/'package.json',(json.dumps(package,sort_keys=True)+'\n').encode(),0o600)
        except BaseException:
            for target,(data,mode) in backups.items(): atomic(target,data,mode)
            if helper.exists(): helper.unlink()
            raise
        print('atualizacao_comparacao_instalada')

try: main()
except Exception as exc:
    print('STOP: '+(str(exc) if isinstance(exc,RuntimeError) else 'Atualização administrativa indisponível.'))
    raise SystemExit(1)
PY
