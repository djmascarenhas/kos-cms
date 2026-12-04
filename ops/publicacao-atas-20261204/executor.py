#!/usr/bin/python3 -I
"""Fixed, one-release CMS executor: analyze/prepare/publish/status/rollback.

All privileged inputs are installed root-owned and verified. No caller options,
configuration output, credential access, migrations, KOS or proxy operations.
"""
import datetime
import fcntl
import hashlib
import importlib.machinery
import importlib.util
import json
import os
from pathlib import Path
import pwd
import re
import shutil
import signal
import socket
import subprocess
import sys
import tarfile
import tempfile
import time

STATE = Path('/var/lib/kos-cms-atas-20261204')
APP = Path('/opt/kos-cms/app')
OLD = 'sha256:6ac2359a09ff5b7ac488736b813af40b8df743fa0dba92cb3e2b39884dad25a4'
ORIGIN_TAG = 'kos-cms-cms:atas-origin-6ac2359a09ff-20261204'
RELEASE = '8f28d0904fe8c54e8f6e990ce08770b93a532232'
AUDITOR = '/usr/local/sbin/kos-cms-auditoria-atas-20261203'
PINS = {
    'library.py': 'b1131a9c47971a1fcb97cdb858dd6f8aca669383019d6e2c41ea47f507346717',
    'compose-hash': 'c57ab918abd5b05ca7e7d0f275875dd1330a695074f309dc9eab1b49efafcd4b',
    'painel.tsx': '1b237fec78c87244fa69bcae3b6fd60701d4c53bbbd689ef9ce1ce83589b33c3',
    'pagina.tsx': '7a420d28e2d7ed040a81efdcc5288107deee80dd876f32b7a4dcd742efa18183',
}
ENV = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'HOME': '/root',
       'DOCKER_HOST': 'unix:///var/run/docker.sock', 'GIT_TERMINAL_PROMPT': '0',
       'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null'}
NEW_ROUTE = '/admin/planejamento/atas-audio/page'
OPS = {f'kos-cms-atas-{name}-20261204': name for name in ('analisar', 'preparar', 'publicar', 'estado', 'reverter')}
LIB = None

def log(message):
    print(message, flush=True)

def fail(message):
    raise RuntimeError(message)

def sha(path):
    path = Path(path)
    if path.is_symlink() or not path.is_file():
        fail('Arquivo obrigatório ausente ou simbólico.')
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

def run(args, *, timeout=120, build=False):
    try:
        if build:
            with (STATE/'build.log').open('ab') as output:
                proc = subprocess.run(args, env=ENV, stdin=subprocess.DEVNULL, stdout=output,
                                      stderr=output, timeout=timeout)
            if proc.returncode:
                fail('Build falhou; log administrativo preservado, sem troca de serviços.')
            return ''
        proc = subprocess.run(args, env=ENV, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, timeout=timeout)
        if proc.returncode:
            fail('Operação restrita falhou: ' + Path(args[0]).name)
        return proc.stdout.decode('utf8').strip()
    except (OSError, UnicodeError, subprocess.TimeoutExpired):
        fail('Operação restrita indisponível ou excedeu o tempo.')

def compose(*args, override=False):
    command = ['/usr/bin/docker', 'compose', '--project-directory', str(APP), '-f', str(APP/'docker-compose.production.yml')]
    if override:
        command += ['-f', str(STATE/'compose-image.yml')]
    return run(command + list(args), timeout=300)

def containers(allow_cms_stopped=False):
    result = {}
    for name in ('cms', 'kos', 'proxy'):
        cid = compose('ps', '--all', '-q', name) if allow_cms_stopped and name == 'cms' else compose('ps', '-q', name)
        if not cid and allow_cms_stopped and name == 'cms':
            result[name] = {'container': None, 'image': None}
            continue
        if not re.fullmatch('[0-9a-f]{64}', cid):
            fail('Contêiner de produção não identificado: ' + name)
        fields = run(['/usr/bin/docker', 'inspect', '--format', '{{.Image}} {{.State.Status}}', cid]).split()
        if len(fields) != 2 or not re.fullmatch('sha256:[0-9a-f]{64}', fields[0]) or (fields[1] != 'running' and not (allow_cms_stopped and name == 'cms')):
            fail('Serviço não está em execução: ' + name)
        result[name] = {'container': cid, 'image': fields[0]}
    return result

def image_id(image):
    value = run(['/usr/bin/docker', 'image', 'inspect', '--format', '{{.Id}}', image])
    if not re.fullmatch('sha256:[0-9a-f]{64}', value):
        fail('Imagem inválida.')
    return value

def layers(image):
    value = json.loads(run(['/usr/bin/docker', 'image', 'inspect', '--format', '{{json .RootFS.Layers}}', image]))
    if not isinstance(value, list) or not value or any(not re.fullmatch('sha256:[0-9a-f]{64}', x) for x in value):
        fail('Camadas não verificáveis.')
    return value

def probe(image=None, container=None):
    helper = (STATE/'artifact-normalization.js').read_text(encoding='utf8')
    code = 'const artifactNormalizer=(()=>{const module={exports:{}};\n' + helper + '\nreturn module.exports;})();\n' + (STATE/'probe.js').read_text(encoding='utf8')
    if container:
        args = ['/usr/bin/docker', 'exec', '--user', '65534:65534', container, 'node', '-e', code]
    else:
        args = ['/usr/bin/docker', 'run', '--rm', '--network', 'none', '--read-only', '--cap-drop', 'ALL',
                '--security-opt', 'no-new-privileges', '--user', '65534:65534', '--entrypoint', 'node', image, '-e', code]
    value = json.loads(run(args, timeout=600))
    if not isinstance(value, dict) or not isinstance(value.get('entries'), list) or not isinstance(value.get('routes'), list):
        fail('Inventário inválido.')
    entries = value['entries']
    names = [row[0] for row in entries]
    if len(entries) < 100 or len(names) != len(set(names)):
        fail('Inventário incompleto ou duplicado.')
    for row in entries:
        if not isinstance(row, list) or row[1] not in ('file', 'directory', 'link'):
            fail('Tipo inesperado no inventário.')
        if row[1] == 'file' and (len(row) != 7 or any(not re.fullmatch('[0-9a-f]{64}', v) for v in row[5:])):
            fail('Hash de arquivo inválido.')
    return value

def inventory(value, semantic=True, dependencies=False):
    result = {}
    for row in value['entries']:
        name, kind = row[:2]
        if dependencies and not (name.startswith('node_modules/') or '/node_modules/' in name or name.startswith('packages/') or name in ('package.json', 'apps/cms/package.json')):
            continue
        result[name] = row[1:5] + [row[6] if semantic else row[5]] if kind == 'file' else row[1:]
    return result

def comparison(a, b):
    strict_a, strict_b = inventory(a, False), inventory(b, False)
    norm_a, norm_b = inventory(a), inventory(b)
    strict = sorted(k for k in strict_a.keys() | strict_b.keys() if strict_a.get(k) != strict_b.get(k))
    semantic = sorted(k for k in norm_a.keys() | norm_b.keys() if norm_a.get(k) != norm_b.get(k))
    detail=[]
    for name in semantic:
        left,right=strict_a.get(name),strict_b.get(name)
        detail.append({'path':name,'metadata_equal':bool(left and right and left[:4]==right[:4]),
                       'strict_content_equal':bool(left and right and left[0]=='file' and right[0]=='file' and left[4:]==right[4:])})
    return {'strict_differences': strict, 'unexplained_differences': semantic,'unexplained_details':detail,
            'generated_artifacts_equivalent': [k for k in strict if k not in semantic],
            'trace_order_only': [k for k in strict if k not in semantic and k.endswith('.nft.json')],
            'routes_equal': a['routes'] == b['routes'], 'versions': [a['versions'], b['versions']]}

def cache_check(cid):
    text = run(['/usr/bin/docker', 'diff', cid])
    ancestors = {'/app', '/app/apps', '/app/apps/cms', '/app/apps/cms/.next'}
    counts = {'cache': 0, 'ancestors': 0}
    for line in text.splitlines():
        match = re.fullmatch(r'([ACD]) (/app(?:/.*)?)', line)
        if not match:
            continue
        operation, path = match.groups()
        if path in ancestors and operation == 'C':
            counts['ancestors'] += 1
        elif path == '/app/apps/cms/.next/cache' or path.startswith('/app/apps/cms/.next/cache/'):
            counts['cache'] += 1
        else:
            fail('Alteração em /app fora do cache conhecido; exige revisão.')
    return counts

def config_hash(cid=None):
    fields = run([str(STATE/'compose-hash'), '--project-directory', str(APP), '-f', str(APP/'docker-compose.production.yml'), 'config', '--hash', 'cms']).split()
    if len(fields) != 2 or fields[0] != 'cms' or not re.fullmatch('[0-9a-f]{64}', fields[1]):
        fail('Configuração Compose não verificável.')
    if cid:
        label = run(['/usr/bin/docker', 'inspect', '--format', '{{index .Config.Labels "com.docker.compose.config-hash"}}', cid])
        if label != fields[1]:
            fail('Configuração Compose efetiva diverge da configuração original.')
    return fields[1]

def mounts(cid):
    return sorted(json.loads(run(['/usr/bin/docker', 'inspect', '--format', '{{json .Mounts}}', cid])), key=lambda x: x['Destination'])

def github():
    fields = run(['/usr/bin/git', '-c', 'credential.helper=', 'ls-remote', '--exit-code',
                  'https://github.com/djmascarenhas/kos-cms.git', 'refs/heads/main']).split()
    if not fields or fields[0] != RELEASE:
        fail('main mudou desde a revisão da página.')

def atomic(name, value):
    fd, filename = tempfile.mkstemp(prefix='.state-', dir=STATE)
    try:
        with os.fdopen(fd, 'w', encoding='utf8') as stream:
            json.dump(value, stream, ensure_ascii=False, sort_keys=True, indent=2)
            stream.write('\n')
        os.replace(filename, STATE/name)
    finally:
        if os.path.exists(filename):
            os.unlink(filename)

def read_state(name):
    target = STATE/name
    if target.is_symlink() or target.stat().st_uid != 0 or target.stat().st_mode & 0o077:
        fail('Registro de release inválido.')
    return json.loads(target.read_text(encoding='utf8'))

def report(name, value):
    atomic(name + '.json', value)
    account = pwd.getpwnam('codex')
    folder = Path(tempfile.mkdtemp(prefix='kos-atas-' + name + '-', dir='/tmp'))
    os.chmod(folder, 0o700)
    target = folder/'relatorio.json'
    target.write_text(json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + '\n', encoding='utf8')
    os.chmod(target, 0o600)
    os.chown(target, account.pw_uid, account.pw_gid)
    os.chown(folder, account.pw_uid, account.pw_gid)
    log('relatorio=' + str(target))

def prerequisites():
    if sha(APP/'apps/cms/Dockerfile') != LIB.DOCKERFILE_SHA or sha(APP/'apps/cms/app/admin/page.tsx') != LIB.PANEL_SHA:
        fail('Dockerfile ou painel mudou desde a revisão.')
    page = APP/'apps/cms/app/admin/planejamento/atas-audio/page.tsx'
    if page.exists() or page.is_symlink():
        fail('Página já existe no checkout de produção.')
    github()
    services = containers()
    if services['cms']['image'] != OLD:
        fail('Imagem ativa mudou desde a revisão.')
    config = config_hash(services['cms']['container'])
    cache = cache_check(services['cms']['container'])
    active = probe(image=OLD)
    runtime = probe(container=services['cms']['container'])
    if inventory(active) != inventory(runtime) or active['routes'] != runtime['routes']:
        fail('Sistema /app em execução difere da imagem além do cache autorizado.')
    return services, config, cache, active

def analyze():
    services, config, cache, active = prerequisites()
    backup = LIB.verify_backup()
    result = {'active_image': OLD, 'approved_commit': RELEASE, 'backup': backup,
              'services': services, 'runtime_cache': cache, 'active_versions': active['versions'],
              'active_app_fingerprint': digest(inventory(active)), 'active_routes': active['routes']}
    reference = 'kos-cms-cms:preflight-preflight-y2jzqvik'
    try:
        ref_id = image_id(reference)
    except RuntimeError:
        result['historical_reference'] = 'image_unavailable'
    else:
        reference_probe = probe(image=ref_id)
        left, right = layers(OLD), layers(ref_id)
        common = 0
        for a, b in zip(left, right):
            if a != b: break
            common += 1
        result['historical_reference'] = {'image': ref_id, 'initial_layers_shared': common,
                                           **comparison(active, reference_probe)}
    if (STATE/'comparacao-base.json').exists():
        previous=read_state('comparacao-base.json')
        previous_id=previous.get('baseline_image','')
        if re.fullmatch('sha256:[0-9a-f]{64}',previous_id):
            try:
                result['previous_build_not_published']={'image':previous_id,**comparison(active,probe(image=previous_id))}
            except RuntimeError:
                result['previous_build_not_published']={'image':previous_id,'comparison':'unavailable'}
    report('analise', result)
    log('ANALISE_CONCLUIDA; serviços preservados.')

def recipe(compiled_tag, source_hash):
    if not re.fullmatch(r'kos-cms-cms:atas-compiled-(?:base|candidate)-release-[a-z0-9_]+',compiled_tag):
        fail('Imagem compilada fora do escopo.')
    return ('FROM ' + compiled_tag + ' AS compiled\nFROM ' + ORIGIN_TAG + ' AS runner\n'
            'RUN rm -rf /app\nCOPY --from=compiled /app/ /app/\n'
            'LABEL org.opencontainers.image.revision="' + RELEASE + '"\n'
            'LABEL io.kos.cms.source-tree="' + source_hash + '"\n')

def compile_and_rebase(context, work, role, source_hash):
    if sha(context/'apps/cms/Dockerfile')!=LIB.DOCKERFILE_SHA:
        fail('Dockerfile do contexto divergiu da produção revisada.')
    compiled_tag='kos-cms-cms:atas-compiled-'+role+'-'+work.name
    log('Compilando '+role+' com o Dockerfile original, sem alterações.')
    run(['/usr/bin/docker','build','--pull=false','--file',str(context/'apps/cms/Dockerfile'),
         '--tag',compiled_tag,str(context)],timeout=3600,build=True)
    compiled_id=image_id(compiled_tag)
    runner=work/('runner-'+role);runner.mkdir(mode=0o700)
    dockerfile=runner/'Dockerfile'
    dockerfile.write_text(recipe(compiled_tag,source_hash),encoding='utf8')
    tag='kos-cms-cms:atas-'+('base' if role=='base' else 'candidate')+'-'+work.name
    result=build(runner,dockerfile,tag)
    compiled_probe,runtime_probe=probe(image=compiled_id),probe(image=result)
    if inventory(compiled_probe)!=inventory(runtime_probe):
        fail('A composição da imagem de execução alterou os artefatos compilados.')
    report('compilacao-'+role,{'compiled_image':compiled_id,'compiled_versions':compiled_probe['versions'],
                             'runtime_image':result,'runtime_versions':runtime_probe['versions'],
                             'production_dockerfile_sha':LIB.DOCKERFILE_SHA,'runner_recipe_sha':sha(dockerfile)})
    return tag,result,sha(dockerfile)

def build(context, dockerfile, tag):
    if image_id(ORIGIN_TAG) != OLD:
        fail('Tag interna de origem mudou.')
    run(['/usr/bin/docker', 'build', '--pull=false', '--file', str(dockerfile), '--tag', tag, str(context)], timeout=3600, build=True)
    result = image_id(tag)
    if layers(result)[:len(layers(OLD))] != layers(OLD):
        fail('Imagem construída não preserva as camadas da imagem ativa.')
    return result

def smoke(image, role):
    name = 'kos-atas-smoke-' + role + '-' + str(os.getpid())
    cid = None
    paths = ['/', '/admin/login', '/admin', '/admin/sus360', '/admin/documentos', '/admin/usuarios', '/admin/planejamento/atas-audio']
    code = 'const paths=' + json.dumps(paths) + ';(async()=>{const rows=await Promise.all(paths.map(async p=>{const r=await fetch("http://127.0.0.1:3000"+p,{redirect:"manual",signal:AbortSignal.timeout(5000)});await r.arrayBuffer();return [p,{status:r.status,location:r.headers.get("location")}];}));process.stdout.write(JSON.stringify(Object.fromEntries(rows)));})().catch(()=>process.exit(1));'
    try:
        cid = run(['/usr/bin/docker', 'run', '--detach', '--name', name, '--network', 'none', '--read-only',
                   '--tmpfs', '/tmp:rw,noexec,nosuid,size=32m,mode=1777',
                   '--tmpfs', '/app/apps/cms/.next/cache:rw,noexec,nosuid,size=64m,mode=1777',
                   '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--user', '65534:65534',
                   '--entrypoint', 'node', image, 'server.js'])
        if not re.fullmatch('[0-9a-f]{64}', cid):
            fail('Contêiner de teste não identificado.')
        for attempt in range(30):
            try:
                value = json.loads(run(['/usr/bin/docker', 'exec', '--user', '65534:65534', cid, 'node', '-e', code], timeout=90))
                if not isinstance(value, dict) or set(value) != set(paths):
                    fail('Resposta inválida no teste isolado.')
                return value
            except RuntimeError:
                if attempt == 29:
                    raise
                time.sleep(2)
    finally:
        if cid and re.fullmatch('[0-9a-f]{64}', cid):
            run(['/usr/bin/docker', 'rm', '--force', cid])

def check_smoke(old, candidate):
    new_path = '/admin/planejamento/atas-audio'
    for path, response in old.items():
        if path != new_path and response != candidate.get(path):
            fail('Comportamento sem sessão mudou no teste isolado: ' + path)
    for path in ('/admin', '/admin/sus360', '/admin/documentos', '/admin/usuarios', new_path):
        value = candidate[path]
        if value['status'] not in (302, 303, 307, 308) or value['location'] not in ('/admin/login', 'http://127.0.0.1:3000/admin/login'):
            fail('Rota protegida não redirecionou corretamente no teste isolado.')
    if candidate['/admin/login']['status'] != 200:
        fail('Página de login não passou no teste isolado.')

def prepare():
    services, config, cache, active = prerequisites()
    backup = LIB.verify_backup()
    if shutil.disk_usage('/var/lib/docker').free < 4 * 1024**3:
        fail('Espaço livre insuficiente para build e rollback.')
    # Query names only: credential variables must never be inherited into a build.
    keys = run(['/usr/bin/docker', 'image', 'inspect', '--format', '{{range .Config.Env}}{{index (split . "=") 0}}{{"\\n"}}{{end}}', OLD]).splitlines()
    if set(keys) - {'PATH', 'NODE_VERSION', 'YARN_VERSION', 'NODE_ENV', 'PORT', 'HOSTNAME'}:
        fail('Imagem-base possui nomes de variáveis não revisados para uso em build.')
    try:
        origin = image_id(ORIGIN_TAG)
    except RuntimeError:
        run(['/usr/bin/docker', 'image', 'tag', OLD, ORIGIN_TAG])
    else:
        if origin != OLD:
            fail('Tag interna de origem existente aponta para outra imagem.')
    work = Path(tempfile.mkdtemp(prefix='release-', dir=STATE))
    log('Preparando contexto isolado e rastreável.')
    baseline = LIB.snapshot(work)
    before = LIB.source_inventory(baseline)
    base_hash = digest(before)
    candidate = work/'candidato'
    shutil.copytree(baseline, candidate, symlinks=False)
    shutil.copyfile(STATE/'painel.tsx', candidate/'apps/cms/app/admin/page.tsx')
    page = candidate/'apps/cms/app/admin/planejamento/atas-audio/page.tsx'
    page.parent.mkdir(parents=True, exist_ok=False)
    shutil.copyfile(STATE/'pagina.tsx', page)
    after = LIB.source_inventory(candidate)
    changed = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
    if changed != ['apps/cms/app/admin/page.tsx', 'apps/cms/app/admin/planejamento/atas-audio/page.tsx']:
        fail('Candidato contém alterações fora dos dois arquivos aprovados.')
    candidate_hash = digest(after)
    log('Construindo referência e preservando a base da imagem ativa na execução.')
    base_tag,base_id,base_recipe_hash=compile_and_rebase(baseline,work,'base',base_hash)
    base_probe = probe(image=base_id)
    compared = comparison(active, base_probe)
    report('comparacao-base', {'old_image': OLD, 'baseline_image': base_id, **compared})
    if compared['unexplained_differences'] or not compared['routes_equal'] or active['versions'] != base_probe['versions']:
        fail('Reconstrução ainda possui diferenças não explicadas; consulte o relatório de comparação.')
    log('Referência equivalente: executáveis, dependências, metadados e rotas preservados.')
    log('Construindo candidato com a página e o link aprovados.')
    candidate_tag,candidate_id,candidate_recipe_hash=compile_and_rebase(candidate,work,'candidate',candidate_hash)
    target = probe(image=candidate_id)
    if inventory(active, dependencies=True) != inventory(target, dependencies=True):
        fail('Dependências do candidato divergiram da imagem ativa.')
    if target['routes'] != sorted(active['routes'] + [NEW_ROUTE]) or not all(target['markers'].values()):
        fail('Manifesto de rotas, link ou conteúdo aprovado ausente do candidato.')
    log('Testando rotas em contêineres isolados, sem dados ou credenciais de produção.')
    baseline_smoke, candidate_smoke = smoke(OLD, 'base'), smoke(candidate_id, 'candidato')
    check_smoke(baseline_smoke, candidate_smoke)
    current, current_config, _, current_active = prerequisites()
    if current != services or current_config != config or inventory(active) != inventory(current_active):
        fail('Produção mudou durante os builds.')
    if LIB.source_inventory(baseline) != before or LIB.source_inventory(candidate) != after:
        fail('Contexto de build mudou durante os testes.')
    # Recheck the original source, not only its preserved snapshot.
    fresh = work/'recheck'; fresh.mkdir(mode=0o700)
    current_source = LIB.snapshot(fresh)
    if LIB.source_inventory(current_source) != before:
        fail('Origem de produção mudou durante os builds.')
    backup = LIB.verify_backup()
    manifest = {'approved_commit': RELEASE, 'old_image': OLD, 'baseline_image': base_id,
                'candidate_image': candidate_id, 'candidate_tag': candidate_tag, 'services': services,
                'compose_hash': config, 'mounts_fingerprint': digest(mounts(services['cms']['container'])),
                'base_source_fingerprint': base_hash, 'candidate_source_fingerprint': candidate_hash,
                'candidate_app_fingerprint': digest(inventory(target)), 'source_files': after,
                'source_context': str(candidate), 'recipe_fingerprint': candidate_recipe_hash,
                'base_recipe_fingerprint':base_recipe_hash,
                'changed_files': changed, 'baseline_comparison': compared, 'backup': backup,
                'smoke_without_session': candidate_smoke, 'prepared_utc': datetime.datetime.now(datetime.timezone.utc).isoformat()}
    atomic('ready.json', manifest)
    report('preparado', {k: v for k, v in manifest.items() if k not in ('source_files', 'source_context')})
    log('CANDIDATO_PRONTO imagem=' + candidate_id)

def override(tag):
    if not re.fullmatch(r'kos-cms-cms:atas-(?:candidate-release-[a-z0-9_]+|rollback-20261204)', tag):
        fail('Tag fora do escopo de release.')
    fd, name = tempfile.mkstemp(prefix='.compose-', dir=STATE)
    with os.fdopen(fd, 'w', encoding='ascii') as stream:
        stream.write('services:\n  cms:\n    image: ' + tag + '\n')
    os.replace(name, STATE/'compose-image.yml')

def check_other_services(now, saved):
    if any(now[name] != saved[name] for name in ('kos', 'proxy')):
        fail('KOS ou proxy mudou durante a operação.')

def request(url):
    return run(['/usr/bin/curl', '--silent', '--show-error', '--max-time', '5', '--max-redirs', '0',
                '--output', '/dev/null', '--write-out', '%{http_code} %{redirect_url}', url], timeout=8).split(' ', 1)

def public_health(image, protected=False):
    deadline = time.monotonic() + 120
    while time.monotonic() < deadline:
        try:
            now = containers()
            if now['cms']['image'] != image:
                raise RuntimeError()
            home = request('https://cms.chapada.ia.br/')
            login = request('https://cms.chapada.ia.br/admin/login')
            if home[0] != '200' or login[0] != '200':
                raise RuntimeError()
            if protected:
                response = request('https://cms.chapada.ia.br/admin/planejamento/atas-audio')
                if len(response) != 2 or response[0] not in ('302', '303', '307', '308') or not re.fullmatch(r'https://cms\.chapada\.ia\.br/admin/login(?:\?[^\s]*)?', response[1]):
                    raise RuntimeError()
            return now
        except RuntimeError:
            time.sleep(2)
    fail('A imagem ou as verificações públicas não passaram após a troca.')

def rollback(record):
    now = containers(allow_cms_stopped=True)
    if now['cms']['image'] not in (None, record['old_image'], record['candidate_image']):
        fail('Imagem ativa fora desta release; rollback recusado para preservar alterações posteriores.')
    check_other_services(now, record['services'])
    if config_hash() != record['compose_hash']:
        fail('Compose mudou; rollback exige reconciliação administrativa.')
    if image_id('kos-cms-cms:atas-rollback-20261204') != OLD:
        fail('Imagem de rollback não corresponde à imagem preservada.')
    override('kos-cms-cms:atas-rollback-20261204')
    compose('up', '--detach', '--no-deps', '--no-build', '--pull', 'never', 'cms', override=True)
    restored = public_health(OLD)
    check_other_services(restored, record['services'])
    if digest(mounts(restored['cms']['container'])) != record['mounts_fingerprint']:
        fail('Persistência após rollback exige intervenção administrativa.')
    report('rollback', {'image': OLD, 'home': 200, 'services_preserved': True, 'database_restore': False})
    log('ROLLBACK_CONCLUIDO imagem=' + OLD)

def publish():
    record = read_state('ready.json')
    if record.get('approved_commit') != RELEASE or record.get('old_image') != OLD:
        fail('Registro do candidato não corresponde à release autorizada.')
    services, config, _, active = prerequisites()
    if services != record['services'] or config != record['compose_hash']:
        fail('Produção mudou após a preparação.')
    context = Path(record['source_context'])
    if not context.is_relative_to(STATE) or context.is_symlink() or digest(LIB.source_inventory(context)) != record['candidate_source_fingerprint']:
        fail('Contexto do candidato mudou.')
    fresh = Path(tempfile.mkdtemp(prefix='before-publish-', dir=STATE))
    if digest(LIB.source_inventory(LIB.snapshot(fresh))) != record['base_source_fingerprint']:
        fail('Origem de produção mudou após a preparação.')
    if image_id(record['candidate_tag']) != record['candidate_image']:
        fail('Tag candidata não corresponde ao artefato validado.')
    target = probe(image=record['candidate_image'])
    if digest(inventory(target)) != record['candidate_app_fingerprint']:
        fail('Conteúdo da imagem candidata divergiu do validado.')
    backup = LIB.verify_backup()
    rollback_tag = 'kos-cms-cms:atas-rollback-20261204'
    try:
        previous_tag = image_id(rollback_tag)
    except RuntimeError:
        run(['/usr/bin/docker', 'image', 'tag', OLD, rollback_tag])
    else:
        if previous_tag != OLD:
            fail('Tag de rollback existente aponta para outra imagem.')
    record['backup'] = backup
    atomic('rollback.json', record)
    override(record['candidate_tag'])
    log('Publicando somente o serviço CMS.')
    started = False
    try:
        started = True
        compose('up', '--detach', '--no-deps', '--no-build', '--pull', 'never', 'cms', override=True)
        now = public_health(record['candidate_image'], protected=True)
        check_other_services(now, services)
        if digest(mounts(now['cms']['container'])) != record['mounts_fingerprint']:
            fail('Persistência do CMS divergiu após a troca.')
        cache_check(now['cms']['container'])
        actual = probe(container=now['cms']['container'])
        if inventory(actual) != inventory(target) or not all(actual['markers'].values()) or actual['routes'] != target['routes']:
            fail('Aplicação efetiva não corresponde à imagem candidata.')
        started = False
        result = {'approved_commit': RELEASE, 'candidate_source_fingerprint': record['candidate_source_fingerprint'],
                  'running_image': record['candidate_image'], 'services': now, 'public_home': 200,
                  'public_login': 200, 'new_route_protected_without_session': True,
                  'compiled_link_and_content': True, 'authenticated_browser_check': 'unavailable_requires_admin_session',
                  'other_services_preserved': True, 'backup': backup, 'rollback_image': OLD,
                  'rollback_command': 'sudo -n /usr/local/sbin/kos-cms-atas-reverter-20261204',
                  'completed_utc': datetime.datetime.now(datetime.timezone.utc).isoformat()}
        report('publicado', result)
        log('PUBLICADO imagem=' + record['candidate_image'] + ' commit=' + RELEASE)
    except BaseException:
        if started:
            log('Verificação falhou; iniciando rollback de código.')
            try:
                rollback(record)
            except BaseException:
                log('URGENTE: rollback não foi comprovado; intervenção administrativa necessária.')
        raise

def status():
    value = {'services': containers(allow_cms_stopped=True), 'home': request('https://cms.chapada.ia.br/'),
             'new_route': request('https://cms.chapada.ia.br/admin/planejamento/atas-audio')}
    for name in ('ready.json', 'publicado.json', 'rollback.json'):
        if (STATE/name).exists():
            record = read_state(name)
            value[name] = {k: record[k] for k in ('approved_commit', 'candidate_image', 'running_image', 'candidate_source_fingerprint') if k in record}
    report('estado', value)

def main():
    global LIB
    operation = OPS.get(Path(sys.argv[0]).name)
    if os.geteuid() != 0 or len(sys.argv) != 1 or socket.gethostname().split('.')[0] != 'srv1895964' or not operation:
        fail('Execução, argumentos ou host fora do escopo.')
    if STATE.is_symlink() or not STATE.is_dir() or STATE.stat().st_uid != 0 or STATE.stat().st_mode & 0o077:
        fail('Instalação restrita inválida.')
    installed = read_state('package.json')
    if sha(Path(sys.argv[0])) != installed['code']['executor.py']:
        fail('Executável administrativo diverge do pacote instalado.')
    for name, expected in {**PINS, **installed['code']}.items():
        target = STATE/name
        if target.stat().st_uid != 0 or target.stat().st_mode & 0o022 or sha(target) != expected:
            fail('Artefato administrativo divergente.')
    if sha(AUDITOR) != '241ecf1d660dac518e24c6c6568c60d58cc5d49d9d30a521baf92b88507fe0e2':
        fail('Auditor de backup mudou.')
    loader = importlib.machinery.SourceFileLoader('kos_release_library', str(STATE/'library.py'))
    spec = importlib.util.spec_from_loader(loader.name, loader)
    LIB = importlib.util.module_from_spec(spec)
    loader.exec_module(LIB)
    LIB.STATE = STATE
    LIB.LOG = STATE/'build.log'
    LIB.ENV = ENV
    with (STATE/'lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        def interrupted(signum, frame):
            fail('Execução administrativa interrompida.')
        signal.signal(signal.SIGTERM, interrupted)
        signal.signal(signal.SIGINT, interrupted)
        if operation == 'analisar': analyze()
        elif operation == 'preparar': prepare()
        elif operation == 'publicar': publish()
        elif operation == 'estado': status()
        elif operation == 'reverter': rollback(read_state('rollback.json'))

if __name__ == '__main__':
    try:
        main()
    except BaseException as exc:
        message = str(exc) if isinstance(exc, RuntimeError) else 'Falha restrita; evidências administrativas preservadas.'
        log('STOP: ' + message)
        sys.exit(1)
