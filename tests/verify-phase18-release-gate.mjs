import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evaluateRelease,evaluateLimitedRelease} from '../scripts/phase18-release-gate.mjs';
const current=JSON.parse(fs.readFileSync(new URL('../architecture/phase18-release-gate.json',import.meta.url),'utf8'));
const passed=()=>({...current,productionAuthorized:true,authorization:{approvedBy:'Test reviewer',approvedAt:'2026-12-15T00:00:00Z',evidence:'fixture only'},gates:Object.fromEntries(Object.keys(current.gates).map(k=>[k,'passed']))});
test('blocked fixture cannot be approved by a successful build alone',()=>{const g={...passed(),productionAuthorized:false,authorization:null,gates:{...passed().gates,fullModelReadiness:'blocked',panoramaCaptures:'blocked'}};const s=evaluateRelease(g);assert.equal(s.ready,false);assert.equal(s.authorized,false);assert(s.missing.includes('fullModelReadiness'));assert(s.missing.includes('panoramaCaptures'));});
test('even explicit authorization cannot bypass an incomplete gate',()=>{const g=passed();g.gates.mobileUsability='pending';assert.equal(evaluateRelease(g).ready,false);});
test('missing authorization or evidence prevents release despite passed gates',()=>{const g=passed();g.authorization=null;assert.equal(evaluateRelease(g).ready,false);g.authorization={approvedBy:'test',approvedAt:'invalid',evidence:'x'};assert.equal(evaluateRelease(g).ready,false);});
test('fully passed and explicitly authorized fixture is accepted',()=>assert.equal(evaluateRelease(passed()).ready,true));

test('limited deployment does not falsely pass full acceptance and requires exact tree and acknowledged gaps',()=>{const g=passed();g.reviewedRevision='a'.repeat(40);g.gates.performanceBudgets='failed';g.deploymentException={type:'limited-release',reviewedRevision:g.reviewedRevision,evidence:'fixture',acknowledgedOutstanding:['performanceBudgets']};assert.equal(evaluateRelease(g).ready,false);assert.equal(evaluateLimitedRelease(g,true),true);assert.equal(evaluateLimitedRelease(g,false),false);g.gates.mobileUsability='pending';assert.equal(evaluateLimitedRelease(g,true),false);g.productionAuthorized=false;assert.equal(evaluateLimitedRelease(g,true),false);});
