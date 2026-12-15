// Run the unchanged legacy verification suite on both isolated checkouts.
// Source provenance is checked by git blob identity AND generated GLB hashes.
import fs from 'node:fs';import path from 'node:path';import {execFileSync,spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';
const baseline=path.resolve(process.env.P18_BASELINE||'../AutoMinds-Spaces-Phase18-Baseline-f344142'),head=process.cwd(),expected='f344142bbf20b0280728958e481552c409c7a447';
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024}).trim();
const sha=b=>createHash('sha256').update(b).digest('hex');
const report={baseline:git(baseline,'rev-parse','HEAD'),head:git(head,'rev-parse','HEAD'),source:{},tests:[],status:'running'};
const out=path.join(head,'phase18-architectural-regression.json'),save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
if(report.baseline!==expected)throw Error('Unexpected baseline checkout');
const protectedDirs=['public/ifc','architecture'];
for(const dir of protectedDirs){const a=git(baseline,'ls-tree','-r','HEAD','--',dir),b=git(head,'ls-tree','-r','HEAD','--',dir);report.source[dir]={baselineEntries:a.split('\n').filter(Boolean).length,headEntries:b.split('\n').filter(Boolean).length,identical:a===b};}
const read=(cwd,file)=>JSON.parse(fs.readFileSync(path.join(cwd,file),'utf8'));
const original=read(baseline,'public/ifc/house/manifest.json'),current=read(head,'public/ifc/house/manifest.json'),built=read(head,'dist/ifc/house/manifest.json');
const layers=[];for(const l of original.layers){const rel=l.glb.slice(1),a=fs.readFileSync(path.join(baseline,'public',rel)),b=fs.readFileSync(path.join(head,'public',rel)),c=fs.readFileSync(path.join(head,'dist',rel));const hash=sha(a),m=built.layers.find(x=>x.name===l.name);layers.push({name:l.name,bytes:a.length,sha256:hash,sourceEqual:hash===sha(b),builtEqual:hash===sha(c),compressionHashMatches:m?.phase13Compression?.sha256===hash});}
report.source.geometry={sourceManifestEqual:JSON.stringify(original)===JSON.stringify(current),layers:layers.length,sourceIdentical:layers.filter(l=>l.sourceEqual).length,builtIdentical:layers.filter(l=>l.builtEqual).length,compressionHashMatches:layers.filter(l=>l.compressionHashMatches).length,bytes:layers.reduce((n,l)=>n+l.bytes,0),indexedElements:Object.keys(read(head,'public/ifc/house/source-elements.json')).length,knownExclusions:current.missingOrFailed,layersEvidence:layers};
const tests=fs.readdirSync(path.join(baseline,'tests')).filter(f=>/^verify-.*\.mjs$/.test(f)).sort();
report.source.legacyTestsUnmodified=tests.every(f=>sha(fs.readFileSync(path.join(baseline,'tests',f)))===sha(fs.readFileSync(path.join(head,'tests',f))));
save();console.log('SOURCE',JSON.stringify({...report.source,geometry:{...report.source.geometry,layersEvidence:undefined}}));
const logDir=path.join(head,'phase18-regression-logs');fs.mkdirSync(logDir,{recursive:true});
for(const name of tests){const row={name};for(const [key,cwd] of [['baseline',baseline],['candidate',head]]){
 const start=Date.now(),res=spawnSync(process.execPath,[path.join('tests',name)],{cwd,encoding:'utf8',timeout:60000,maxBuffer:12*1024*1024,env:process.env});
 const log=(res.stdout??'')+'\n'+(res.stderr??'')+'\n'+(res.error?.message??'');fs.writeFileSync(path.join(logDir,key+'-'+name+'.log'),log);
 row[key]={pass:res.status===0,exit:res.status,error:res.error?.message??null,ms:Date.now()-start,tail:res.status===0?null:log.slice(-2200)};
 }
 row.classification=row.candidate.pass?'pass':row.baseline.pass?'regression':'pre-existing-or-environment';report.tests.push(row);save();console.log(row.classification,name,row.baseline.exit,row.candidate.exit);
}
report.summary={total:tests.length,baselinePassed:report.tests.filter(t=>t.baseline.pass).length,candidatePassed:report.tests.filter(t=>t.candidate.pass).length,newFailures:report.tests.filter(t=>t.classification==='regression').map(t=>t.name),existingFailures:report.tests.filter(t=>t.classification==='pre-existing-or-environment').map(t=>t.name)};
report.status=report.summary.newFailures.length||report.summary.candidatePassed!==tests.length?'needs-review':'static-suite-passed';
save();console.log('SUMMARY',JSON.stringify(report.summary));if(report.status!=='static-suite-passed')process.exitCode=1;
