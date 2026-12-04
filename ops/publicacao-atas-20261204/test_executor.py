"""Offline safety checks. No production filesystem, Docker or credentials."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('release', HERE/'executor.py')
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='kos-atas-tests-')
        self.addCleanup(self.temp.cleanup)

    def fixture(self, name, build='build-alpha', trace=None):
        root = Path(self.temp.name)/name
        data = {
            'apps/cms/.next/BUILD_ID': build,
            'apps/cms/.next/server/app-paths-manifest.json': json.dumps({'/admin/page': 'app/admin/page.js'}),
            'apps/cms/.next/server/app/admin/page.js': 'const link="/admin/planejamento/atas-audio";',
            'apps/cms/.next/server/app/admin/planejamento/atas-audio/page.js': 'const title="Do PRD ao piloto"; const phase="Alinhamento institucional";',
            'apps/cms/.next/server/page.js.nft.json': json.dumps({'version': 1, 'files': trace or ['a.js', 'b.js']}),
            'apps/cms/.next/static/' + build + '/file.js': 'const id="' + build + '";',
            'apps/cms/.next/server/code.js.map': json.dumps({'version': 3, 'sourcesContent': ['const behavior = 1;']}),
            'node_modules/next/package.json': json.dumps({'version': '16.2.9'}),
        }
        for name, content in data.items():
            target = root/name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf8')
        return root

    def probe(self, root, success=True):
        code = (HERE/'probe.js').read_text()
        code = code.replace("const root = '/app', next = '/app/apps/cms/.next';",
                            'const root = ' + json.dumps(str(root)) + ', next = ' + json.dumps(str(root/'apps/cms/.next')) + ';')
        code = code.replace("require('/app/node_modules/next/package.json')", 'require(' + json.dumps(str(root/'node_modules/next/package.json')) + ')')
        result = subprocess.run(['node', '-e', code], capture_output=True, text=True, timeout=20)
        if not success:
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(result.stdout, '')
            return
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def test_only_build_id_and_trace_order_normalized(self):
        a = self.probe(self.fixture('a'))
        b = self.probe(self.fixture('b', build='build-bravo', trace=['b.js', 'a.js']))
        result = release.comparison(a, b)
        self.assertEqual(result['unexplained_differences'], [])
        self.assertEqual(result['trace_order_only'], ['apps/cms/.next/server/page.js.nft.json'])
        self.assertTrue(result['routes_equal'])

    def test_dependency_removed_not_hidden_by_sort(self):
        a = self.probe(self.fixture('a'))
        b = self.probe(self.fixture('b', trace=['a.js']))
        self.assertIn('apps/cms/.next/server/page.js.nft.json', release.comparison(a,b)['unexplained_differences'])

    def test_duplicate_trace_not_dropped(self):
        a = self.probe(self.fixture('a'))
        b = self.probe(self.fixture('b', trace=['a.js','b.js','a.js']))
        self.assertNotEqual(release.inventory(a), release.inventory(b))

    def test_code_and_source_maps_are_compared(self):
        a, b = self.fixture('a'), self.fixture('b')
        for rel in ('apps/cms/.next/server/app/admin/page.js', 'apps/cms/.next/server/code.js.map'):
            target = b/rel
            target.write_text(target.read_text().replace('behavior = 1', 'behavior = 2').replace('const link', 'const changed'))
        changed = release.comparison(self.probe(a), self.probe(b))['unexplained_differences']
        self.assertEqual(len(changed), 2)

    def test_metadata_is_preserved(self):
        a, b = self.fixture('a'), self.fixture('b')
        (b/'apps/cms/.next/server/app/admin/page.js').chmod(0o600)
        self.assertNotEqual(release.inventory(self.probe(a)), release.inventory(self.probe(b)))

    def test_cache_excluded_and_ancestor_permissions_compared(self):
        a, b = self.fixture('a'), self.fixture('b')
        cache = b/'apps/cms/.next/cache'
        cache.mkdir()
        (cache/'runtime.tmp').write_text('generated')
        self.assertEqual(release.inventory(self.probe(a)), release.inventory(self.probe(b)))
        (b/'apps/cms/.next').chmod(0o700)
        self.assertNotEqual(release.inventory(self.probe(a)), release.inventory(self.probe(b)))

    def test_secret_filename_refused_without_content(self):
        a = self.fixture('a')
        (a/'.env').write_text('do-not-read-or-emit')
        self.probe(a, success=False)

    def test_external_symlink_refused(self):
        a = self.fixture('a')
        (a/'external').symlink_to('/etc')
        self.probe(a, success=False)


class GuardTests(unittest.TestCase):
    def test_cache_check_refuses_code_changes(self):
        with patch.object(release, 'run', return_value='C /app\nC /app/apps/cms/.next/server/app/admin/page.js'):
            with self.assertRaises(RuntimeError): release.cache_check('fixed')

    def test_cache_check_allows_only_known_cache_and_ancestors(self):
        with patch.object(release, 'run', return_value='C /app\nA /app/apps/cms/.next/cache/x'):
            self.assertEqual(release.cache_check('fixed'), {'cache': 1, 'ancestors': 1})

    def test_recipe_preserves_production_file_and_uses_pinned_origin(self):
        original = 'FROM node:24-alpine AS builder\nRUN npm ci\nFROM node:24-alpine AS runner\nCOPY --from=builder /app/app /app\n'
        result = release.recipe(original, 'a'*64)
        self.assertEqual(result.count('FROM ' + release.ORIGIN_TAG), 2)
        self.assertIn('ENV NODE_ENV=\n', result)
        self.assertIn('RUN rm -rf /app', result)
        self.assertIn('RUN npm ci', original)
        self.assertNotIn(release.ORIGIN_TAG, original)
        with self.assertRaises(RuntimeError): release.recipe('unexpected', 'a'*64)

    def test_http_regression_stops(self):
        baseline = {p: {'status': 307, 'location': '/admin/login'} for p in ('/admin','/admin/sus360','/admin/documentos','/admin/usuarios')}
        baseline['/admin/login'] = {'status': 200, 'location': None}
        baseline['/'] = {'status': 200, 'location': None}
        baseline['/admin/planejamento/atas-audio'] = {'status': 404, 'location': None}
        candidate = {k: dict(v) for k,v in baseline.items()}
        candidate['/admin/planejamento/atas-audio'] = {'status': 307, 'location': '/admin/login'}
        release.check_smoke(baseline,candidate)
        candidate['/admin/sus360'] = {'status': 200, 'location': None}
        with self.assertRaises(RuntimeError): release.check_smoke(baseline,candidate)

    def test_rollback_handles_absent_or_stopped_cms(self):
        saved = {'cms': {'container': 'old', 'image': release.OLD}, 'kos': {'container': 'k', 'image': 'ki'}, 'proxy': {'container': 'p', 'image': 'pi'}}
        stopped = {**saved, 'cms': {'container': None, 'image': None}}
        record = {'old_image': release.OLD, 'candidate_image': 'new', 'services': saved, 'compose_hash': 'hash', 'mounts_fingerprint': release.digest([])}
        with patch.object(release,'containers',return_value=stopped), patch.object(release,'config_hash',return_value='hash'), patch.object(release,'image_id',return_value=release.OLD), patch.object(release,'override') as override, patch.object(release,'compose') as compose, patch.object(release,'public_health',return_value=saved), patch.object(release,'mounts',return_value=[]), patch.object(release,'report'):
            release.rollback(record)
            self.assertEqual(compose.call_args.args[-1], 'cms')
            self.assertIn('--no-deps', compose.call_args.args)
            override.assert_called_once_with('kos-cms-cms:atas-rollback-20261204')

    def test_rollback_refuses_later_deployment(self):
        record = {'old_image': release.OLD, 'candidate_image': 'new'}
        with patch.object(release, 'containers', return_value={'cms': {'image': 'another-release'}}), patch.object(release, 'compose') as compose:
            with self.assertRaises(RuntimeError): release.rollback(record)
            compose.assert_not_called()

    def test_wrappers_accept_only_fixed_operations(self):
        self.assertEqual(set(release.OPS.values()), {'analisar','preparar','publicar','estado','reverter'})
        with patch.object(release.sys, 'argv', ['kos-cms-atas-publicar-20261204','arbitrary']), patch.object(release.os,'geteuid',return_value=0):
            with self.assertRaises(RuntimeError): release.main()

    def test_publish_never_switches_if_prerequisite_fails(self):
        record = {'approved_commit': release.RELEASE, 'old_image': release.OLD}
        with patch.object(release, 'read_state', return_value=record), patch.object(release, 'prerequisites', side_effect=RuntimeError('divergent')), patch.object(release, 'compose') as compose:
            with self.assertRaises(RuntimeError): release.publish()
            compose.assert_not_called()

    def test_switch_failure_invokes_rollback(self):
        with tempfile.TemporaryDirectory(prefix='kos-publish-test-') as d:
            state = Path(d)
            context = state/'candidate'; context.mkdir()
            target = {'entries': [['file','file',0o644,0,0,'a'*64,'a'*64]]}
            services = {'cms': {'container':'c','image':release.OLD},'kos':{'container':'k','image':'ki'},'proxy':{'container':'p','image':'pi'}}
            record = {'approved_commit':release.RELEASE,'old_image':release.OLD,'services':services,
                'compose_hash':'hash','source_context':str(context),'candidate_source_fingerprint':release.digest({}),
                'base_source_fingerprint':release.digest({}),'candidate_tag':'kos-cms-cms:atas-candidate-release-test',
                'candidate_image':'new','candidate_app_fingerprint':release.digest(release.inventory(target))}
            lib = SimpleNamespace(source_inventory=lambda p:{}, snapshot=lambda p:p, verify_backup=lambda:'current')
            def image(name): return 'new' if name == record['candidate_tag'] else release.OLD
            with patch.object(release,'STATE',state), patch.object(release,'LIB',lib), patch.object(release,'read_state',return_value=record), patch.object(release,'prerequisites',return_value=(services,'hash',{},None)), patch.object(release,'image_id',side_effect=image), patch.object(release,'probe',return_value=target), patch.object(release,'atomic'), patch.object(release,'override'), patch.object(release,'compose',side_effect=RuntimeError('switch failed')), patch.object(release,'rollback') as rollback:
                with self.assertRaises(RuntimeError): release.publish()
                rollback.assert_called_once_with(record)


if __name__ == '__main__':
    unittest.main()
