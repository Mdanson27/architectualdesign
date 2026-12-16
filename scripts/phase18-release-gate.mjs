import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const file=new URL('../architecture/phase18-release-gate.json',import.meta.url);
const gate=JSON.parse(fs.readFileSync(file,'utf8'));
const required=['build','sourceIntegrity','legacyRegression','fullModelReadiness','performanceBudgets','runtimeStreaming','panoramaCaptures','fullArchitecturalBrowser','resourceEndurance','graphicsModeVisuals','mobileUsability','physicalDeviceMatrix','sidebarBrowserAcceptance','clientAcceptance','architectAcceptance'];
export function evaluateRelease(g){const missing=required.filter(k=>g?.gates?.[k]!=='passed');const authorized=g?.schema==='autominds.spaces.phase18-release.v1'&&g.productionAuthorized===true&&typeof g.authorization?.approvedBy==='string'&&g.authorization.approvedBy.trim().length>0&&typeof g.authorization?.approvedAt==='string'&&Number.isFinite(Date.parse(g.authorization.approvedAt))&&typeof g.authorization?.evidence==='string'&&g.authorization.evidence.trim().length>0;return {authorized,missing,ready:authorized&&missing.length===0};}
// Strict final acceptance is independent of an explicitly authorized limited release.
// A limited authorization is valid only for the already tested source tree;
// later runtime changes invalidate it. All ordinary Pages build/browser gates remain.
export function evaluateLimitedRelease(g,treeMatches){
 const s=evaluateRelease(g),e=g?.deploymentException;
 return Boolean(s.authorized&&treeMatches===true&&e?.type==='limited-release'&&
  /^[0-9a-f]{40}$/.test(e.reviewedRevision??'')&&e.reviewedRevision===g.reviewedRevision&&
  typeof e.evidence==='string'&&e.evidence.trim()&&
  Array.isArray(e.acknowledgedOutstanding)&&JSON.stringify([...e.acknowledgedOutstanding].sort())===JSON.stringify([...s.missing].sort()));
}
function matchesReviewedTree(g){
 const ref=g?.deploymentException?.reviewedRevision;if(!/^[0-9a-f]{40}$/.test(ref??''))return false;
 try{
  execFileSync('git',['merge-base','--is-ancestor',ref,'HEAD'],{stdio:'ignore'});
  execFileSync('git',['diff','--quiet',ref,'HEAD','--','.',":!architecture/phase18-release-gate.json",":!scripts/phase18-release-gate.mjs",":!tests/verify-phase18-release-gate.mjs",":!.github/workflows/pages.yml",":!docs/phase1825-final-release-review.md"],{stdio:'ignore'});
  return true;
 }catch{return false;}
}
const status=evaluateRelease(gate);const limited=process.argv.includes('--allow-authorized-limited-release')&&evaluateLimitedRelease(gate,matchesReviewedTree(gate));
console.log('PHASE18_RELEASE_GATE',JSON.stringify({...status,limitedReleaseAuthorized:limited,deploymentAllowed:status.ready||limited}));
if(process.argv.includes('--require-approved')&&!status.ready&&!limited)process.exitCode=1;
