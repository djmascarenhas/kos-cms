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
PARSER = Path(os.environ.get('KOS_TEST_ACORN',str(HERE.parents[1]/'node_modules/next/dist/compiled/acorn/acorn.js')))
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
            'apps/cms/.next/server/server-reference-manifest.json': json.dumps({'node':{'00'+'a'*40:{'filename':'app/admin/actions.ts','exportedName':'logout','workers':{'app/admin/page':{'moduleId':'12345','async':True}}}},'edge':{},'encryptionKey':'synthetic-only'}),
        }
        for name, content in data.items():
            target = root/name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf8')
        parser=root/'node_modules/next/dist/compiled/acorn/index.js'
        parser.parent.mkdir(parents=True,exist_ok=True)
        parser.write_bytes(PARSER.read_bytes())
        return root

    def probe(self, root, success=True):
        code = (HERE/'probe.js').read_text()
        helper=(HERE/'artifact-normalization.js').read_text()
        code='const artifactNormalizer=(()=>{const module={exports:{}};\n'+helper+'\nreturn module.exports;})();\n'+code
        code = code.replace("const root = '/app', next = '/app/apps/cms/.next';",
                            'const root = ' + json.dumps(str(root)) + ', next = ' + json.dumps(str(root/'apps/cms/.next')) + ';')
        code = code.replace("require('/app/node_modules/next/package.json')", 'require(' + json.dumps(str(root/'node_modules/next/package.json')) + ')')
        code = code.replace("require('/app/node_modules/next/dist/compiled/acorn')", 'require(' + json.dumps(str(root/'node_modules/next/dist/compiled/acorn')) + ')')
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

    def test_runner_recipe_uses_pinned_origin_and_compiled_artifacts(self):
        result = release.recipe('kos-cms-cms:atas-compiled-base-release-test', 'a'*64)
        self.assertEqual(result.count('FROM ' + release.ORIGIN_TAG), 1)
        self.assertIn('COPY --from=compiled /app/ /app/', result)
        self.assertIn('RUN rm -rf /app', result)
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


class FrameworkArtifactTests(unittest.TestCase):
    def js(self,code):
        preamble='const n=require('+json.dumps(str(HERE/'artifact-normalization.js'))+'); const acorn=require('+json.dumps(str(PARSER.parent))+');\n'
        preamble+='const manifest=(id="00"+"a".repeat(40),moduleId="12345",key="synthetic-key")=>({node:{[id]:{workers:{"app/admin/page":{moduleId,async:true}},filename:"app/admin/actions.ts",exportedName:"logout"}},edge:{},encryptionKey:key});\n'
        result=subprocess.run(['node','-e',preamble+code],capture_output=True,text=True,timeout=20)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_generated_action_id_and_entry_module_alias(self):
        self.js('''const a=manifest(),b=manifest("00"+"b".repeat(40),"67890");
const code=(id,mid)=>`(()=>{var a={};a.modules={${mid}:(a,b,r)=>{r.d(b,{"${id}":()=>logout});async function logout(){return "done";}},456:(a,b,r)=>{var x=r(${mid});}};})();`;
const x=n.create(a,()=>acorn.parse),y=n.create(b,()=>acorn.parse),path="apps/cms/.next/server/app/admin/page.js";
if(x(path,code(Object.keys(a.node)[0],"12345"))!==y(path,code(Object.keys(b.node)[0],"67890")))throw Error("generated alias mismatch");
if(x(path,code(Object.keys(a.node)[0],"12345"))===y(path,code(Object.keys(b.node)[0],"67890").replace('"done"','"changed"')))throw Error("logic change hidden");''')

    def test_action_flags_and_unrelated_constants_not_hidden(self):
        self.js('''const a=manifest(),b=manifest("40"+"b".repeat(40));
const p="apps/cms/.next/server/app/admin/page.js",code=id=>`const id="${id}";`;
if(n.create(a,()=>acorn.parse)(p,code(Object.keys(a.node)[0]))===n.create(b,()=>acorn.parse)(p,code(Object.keys(b.node)[0])))throw Error("action flag hidden");
const f=n.create(a,()=>acorn.parse);
if(f(p,"const amount=12345;")===f(p,"const amount=67890;"))throw Error("constant hidden");''')
        self.js('''const a=manifest(),b=manifest("00"+"b".repeat(40),"67890"),p="apps/cms/.next/server/app/admin/page.js";
const code=mid=>`(()=>{var a={};a.modules={${mid}:(a,b,r)=>{r=external;const x=r(${mid});}};})();`;
if(n.create(a,()=>acorn.parse)(p,code("12345"))===n.create(b,()=>acorn.parse)(p,code("67890")))throw Error("reassigned application call hidden");''')

    def test_action_definition_and_worker_changes_refused(self):
        self.js('''for(const mutate of [m=>m.node[Object.keys(m.node)[0]].exportedName="other",m=>m.node[Object.keys(m.node)[0]].workers["app/admin/page"].async="unsafe"]){
const m=manifest();mutate(m);let refused=false;try{n.create(m,()=>acorn.parse)}catch(_){refused=true}if(!refused)throw Error("definition change accepted");}''')

    def test_async_flag_is_compared(self):
        self.js('''const a=manifest(),b=manifest();b.node[Object.keys(b.node)[0]].workers["app/admin/page"].async=false;
const p="apps/cms/.next/server/server-reference-manifest.json";
if(n.create(a,()=>acorn.parse)(p,JSON.stringify(a))===n.create(b,()=>acorn.parse)(p,JSON.stringify(b)))throw Error("async flag hidden");''')

    def test_template_raw_and_application_registry_order_preserved(self):
        self.js(r'''const f=n.create(manifest(),()=>acorn.parse),p="apps/cms/.next/server/app/admin/page.js";
if(f(p,'const x=String.raw`\\u0061`;')===f(p,'const x=String.raw`a`;'))throw Error("raw template hidden");
const wrap=body=>'(()=>{var a={};a.modules={12345:(a,b,r)=>{'+body+'}};})();';
if(f(p,wrap('config.modules={first:()=>1,second:()=>2};'))===f(p,wrap('config.modules={second:()=>2,first:()=>1};')))throw Error("application property order hidden");''')

    def test_client_records_order_only(self):
        self.js('''const f=n.create(manifest(),()=>acorn.parse),p="apps/cms/.next/server/app/admin/page_client-reference-manifest.js";
const code=x=>'globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST["/admin/page"] = '+JSON.stringify(x);
if(f(p,code({b:2,a:[1,2]}))!==f(p,code({a:[1,2],b:2})))throw Error("record order mismatch");
if(f(p,code({a:[1,2]}))===f(p,code({a:[2,1]})))throw Error("array order hidden");''')

    def test_preview_fields_opaque_but_route_security_compared(self):
        self.js('''const f=n.create(manifest(),()=>acorn.parse),p="apps/cms/.next/prerender-manifest.json";
const d=k=>({preview:{previewModeId:k,previewModeSigningKey:k,previewModeEncryptionKey:k},routes:{"/admin":{initialRevalidateSeconds:false}},version:4});
if(f(p,JSON.stringify(d("synthetic-a")))!==f(p,JSON.stringify(d("synthetic-b"))))throw Error("generated preview mismatch");
const b=d("synthetic-b");b.routes["/admin"].initialRevalidateSeconds=10;
if(f(p,JSON.stringify(d("synthetic-a")))===f(p,JSON.stringify(b)))throw Error("route change hidden");''')

    def test_key_value_opaque_but_edge_reference_compared(self):
        self.js('''const a=manifest(),b=manifest("00"+"b".repeat(40),"67890","synthetic-other");
const x=n.create(a,()=>acorn.parse),y=n.create(b,()=>acorn.parse),p="apps/cms/.next/server/server-reference-manifest.json";
if(x(p,JSON.stringify(a))!==y(p,JSON.stringify(b)))throw Error("generated server key mismatch");
let refused=false;try{x("apps/cms/.next/server/server-reference-manifest.js",'self.__RSC_SERVER_MANIFEST='+JSON.stringify(JSON.stringify(a)))}catch(_){refused=true}if(!refused)throw Error("edge key reference ignored");''')


if __name__ == '__main__':
    unittest.main()
