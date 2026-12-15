import fs from 'node:fs';
const file=new URL('../architecture/phase18-release-gate.json',import.meta.url);
const gate=JSON.parse(fs.readFileSync(file,'utf8'));
const required=['build','sourceIntegrity','legacyRegression','fullModelReadiness','performanceBudgets','runtimeStreaming','panoramaCaptures','fullArchitecturalBrowser','resourceEndurance','graphicsModeVisuals','mobileUsability','physicalDeviceMatrix','sidebarBrowserAcceptance','clientAcceptance','architectAcceptance'];
export function evaluateRelease(g){const missing=required.filter(k=>g?.gates?.[k]!=='passed');const authorized=g?.schema==='autominds.spaces.phase18-release.v1'&&g.productionAuthorized===true&&typeof g.authorization?.approvedBy==='string'&&g.authorization.approvedBy.trim().length>0&&typeof g.authorization?.approvedAt==='string'&&Number.isFinite(Date.parse(g.authorization.approvedAt))&&typeof g.authorization?.evidence==='string'&&g.authorization.evidence.trim().length>0;return {authorized,missing,ready:authorized&&missing.length===0};}
const status=evaluateRelease(gate);console.log('PHASE18_RELEASE_GATE',JSON.stringify(status));
if(process.argv.includes('--require-approved')&&!status.ready)process.exitCode=1;
