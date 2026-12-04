'use strict';
// Equivalence of fixed Next 16.3 build records. Never emit generated keys.
const crypto = require('crypto');
const ordered = x => Array.isArray(x) ? x.map(ordered) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ordered(x[k])])) : x;
const stringify = x => JSON.stringify(ordered(x));
const exactKeys = (x, keys) => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).sort().join('|') === [...keys].sort().join('|');

function create(manifest, getParser) {
  if (!exactKeys(manifest, ['node','edge','encryptionKey']) || !exactKeys(manifest.edge, []) || Object.keys(manifest.node).length !== 1) throw Error('unexpected action manifest');
  const [actionId, record] = Object.entries(manifest.node)[0];
  if (!/^[0-9a-f]{40,64}$/.test(actionId) || !exactKeys(record,['workers','filename','exportedName']) ||
      record.filename !== 'app/admin/actions.ts' || record.exportedName !== 'logout' ||
      !exactKeys(record.workers,['app/admin/page'])) throw Error('unexpected server action');
  const worker = record.workers['app/admin/page'];
  if (!exactKeys(worker,['moduleId','async']) || typeof worker.async !== 'boolean' || typeof worker.moduleId !== 'string' || !/^\d+$/.test(worker.moduleId)) throw Error('unexpected action worker');
  // Keep the action type/argument flag byte. Only its salted digest is aliased.
  const actionAlias = '__NEXT_ACTION_' + actionId.slice(0,2) + '_logout__';
  const moduleId = worker.moduleId, moduleAlias = '__NEXT_ACTION_ENTRY_logout__';

  function actionRecord(data, edgeScript=false) {
    if (!exactKeys(data,['node','edge','encryptionKey']) || !exactKeys(data.edge,[]) ||
        !exactKeys(data.node,[actionId])) throw Error('action manifest mismatch');
    // Recheck the entire non-secret record; do not drop security-relevant fields.
    if (stringify(data.node[actionId]) !== stringify(record)) throw Error('action record changed');
    if (edgeScript && data.encryptionKey !== 'process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY') throw Error('edge key reference changed');
    if (!edgeScript && typeof data.encryptionKey !== 'string') throw Error('generated key missing');
    const nextRecord = {...record, workers: {'app/admin/page': {...worker,moduleId:moduleAlias}}};
    return {node:{[actionAlias]:nextRecord},edge:{},encryptionKey:edgeScript ? data.encryptionKey : '__NEXT_BUILD_GENERATED_KEY__'};
  }

  function compiledAction(text) {
    const parse = getParser();
    const ast = parse(text,{ecmaVersion:'latest',sourceType:'script'});
    // Only the direct registry of the outer Webpack bootstrap is unordered.
    // An application assignment named .modules must keep its execution order.
    const registries=new Set(),outer=ast.body.length===1 && ast.body[0].type==='ExpressionStatement' && ast.body[0].expression;
    function direct(expression) {
      if (expression && expression.type==='SequenceExpression') expression.expressions.forEach(direct);
      else if (expression && expression.type==='AssignmentExpression' && expression.operator==='=' && expression.left.type==='MemberExpression' && !expression.left.computed && expression.left.property.name==='modules' && expression.right.type==='ObjectExpression') registries.add(expression);
    }
    if (outer && outer.type==='CallExpression' && ['ArrowFunctionExpression','FunctionExpression'].includes(outer.callee.type) && outer.callee.body.type==='BlockStatement') {
      for (const statement of outer.callee.body.body) if (statement.type==='ExpressionStatement') direct(statement.expression);
    }
    if (registries.size>1) throw Error('multiple bootstrap registries');
    const parserMetadata=(node,key)=>(['start','end'].includes(key) && typeof node.type==='string') || (key==='raw' && node.type==='Literal');
    function writesBinding(node,name) {
      if (!node || typeof node!=='object') return false;
      if (Array.isArray(node)) return node.some(x=>writesBinding(x,name));
      if (['ArrowFunctionExpression','FunctionExpression','FunctionDeclaration'].includes(node.type)) return false;
      const target=node.type==='AssignmentExpression' ? node.left : node.type==='UpdateExpression' ? node.argument : node.type==='VariableDeclarator' && node.init ? node.id : null;
      const contains=x=>x && typeof x==='object' && (x.type==='Identifier' && x.name===name || Object.values(x).some(v=>Array.isArray(v)?v.some(contains):typeof v==='object' && contains(v)));
      if (target && contains(target)) return true;
      return Object.values(node).some(v=>Array.isArray(v)?v.some(x=>writesBinding(x,name)):typeof v==='object' && writesBinding(v,name));
    }
    function transform(node, requireName=null, factory=false) {
      if (!node || typeof node !== 'object') return node;
      if (Array.isArray(node)) return node.map(x=>transform(x,requireName));
      if (registries.has(node)) {
        const out = {};
        for (const [key,value] of Object.entries(node)) if (!parserMetadata(node,key)) out[key]=transform(value,null);
        const properties=node.right.properties.map(property=>{
          if (property.type !== 'Property' || property.computed || property.kind !== 'init' || !['ArrowFunctionExpression','FunctionExpression'].includes(property.value.type)) throw Error('module registry shape');
          const copy=transform(property,null);
          if (String(property.key.value) === moduleId) copy.key={type:'Literal',value:moduleAlias};
          const parameter=property.value.params[2];
          const requireName=parameter && parameter.type==='Identifier' ? parameter.name : null;
          copy.value=transform(property.value,requireName && !writesBinding(property.value.body,requireName) ? requireName : null,true);
          return copy;
        });
        // This object registers factories. Functions execute only on require(id).
        out.right={type:'ObjectExpression',properties:properties.sort((a,b)=>String(a.key.value).localeCompare(String(b.key.value)))};
        return out;
      }
      if (['ArrowFunctionExpression','FunctionExpression','FunctionDeclaration'].includes(node.type) && !factory) requireName=null;
      const out={};
      for (const [key,value] of Object.entries(node)) {
        if (parserMetadata(node,key)) continue;
        if (node.type==='Literal' && key==='value' && value===actionId) out[key]=actionAlias;
        else if (typeof value==='bigint') out[key]={bigint:value.toString()};
        else if (value instanceof RegExp) out[key]={regexp:value.source,flags:value.flags};
        else out[key]=transform(value,requireName);
      }
      if (requireName && node.type==='CallExpression' && node.callee.type==='Identifier' && node.callee.name===requireName && node.arguments.length===1 && node.arguments[0].type==='Literal' && String(node.arguments[0].value)===moduleId) {
        out.arguments=[{type:'Literal',value:moduleAlias}];
      }
      return out;
    }
    return stringify(transform(ast));
  }

  return function normalize(relative, text) {
    if (/^apps\/cms\/\.next\/server\/app\/.*_client-reference-manifest\.js$/.test(relative)) {
      const match=/^globalThis\.__RSC_MANIFEST=\(globalThis\.__RSC_MANIFEST\|\|\{\}\);globalThis\.__RSC_MANIFEST\[("(?:[^"\\]|\\.)*")\]\s*=\s*(\{[\s\S]*\});?\s*$/.exec(text);
      if (!match) throw Error('client reference manifest shape');
      // JSON records, not executable application object expressions.
      return stringify({route:JSON.parse(match[1]),manifest:JSON.parse(match[2])});
    }
    if (relative==='apps/cms/.next/server/server-reference-manifest.json') return stringify(actionRecord(JSON.parse(text)));
    if (relative==='apps/cms/.next/server/server-reference-manifest.js') {
      const match=/^self\.__RSC_SERVER_MANIFEST=("(?:[^"\\]|\\.)*");?\s*$/.exec(text);
      if (!match) throw Error('edge reference manifest shape');
      return stringify(actionRecord(JSON.parse(JSON.parse(match[1])),true));
    }
    if (relative==='apps/cms/.next/prerender-manifest.json') {
      const data=JSON.parse(text), fields=['previewModeId','previewModeSigningKey','previewModeEncryptionKey'];
      if (!exactKeys(data.preview,fields) || fields.some(k=>typeof data.preview[k]!=='string')) throw Error('preview metadata shape');
      // Three opaque build-generated fields; all routes/configuration still compared.
      data.preview=Object.fromEntries(fields.map(k=>[k,'__NEXT_BUILD_GENERATED_'+k+'__']));
      return stringify(data);
    }
    if (relative==='apps/cms/.next/server/app/admin/page.js') return compiledAction(text);
    return null;
  };
}
module.exports={create};
