"""Render the actual local production build with Chromium, then test access.
Usage: CHROME_BIN=/path/to/chrome python tests/review-phase16.py [output-directory]
Requires playwright and Pillow. Start in the repository with dist already built.
"""
import base64
import json
import math
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

OUT=Path(sys.argv[1] if len(sys.argv)>1 else 'analysis/phase16')
OUT.mkdir(exist_ok=True,parents=True)

class BuildHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        self.path=self.path.removeprefix('/architectualdesign')
        return super().do_GET()
    def log_message(self,*args):
        pass

# Eye positions are surveyed visually in the branch model. Coordinates here
# are original IFC X,Z. Targets in the doorway checks straddle real openings.
VIEWS={
 'F-MASTER':[(116.10,-8.81),(119.34,-8.43),(115.90,-5.41),(117.29,-6.25),(117.15,-5.53),(116.37,-7.18),(118.13,-10.61),(116.81,-13.25)],
 'G-BEDROOM':[(115.78,-13.09),(117.97,-12.65),(113.34,-10.36),(116.01,-11.65),(116.20,-11.13),(116.95,-12.11),(115.39,-11.80),(114.62,-9.74)],
 'F-BEDROOM-2':[(108.62,-12.33),(108.55,-13.70),(110.08,-11.64),(110.03,-13.45),(110.58,-12.47),(109.26,-12.70),(109.42,-12.5),(111.13,-11.51)],
 'F-BEDROOM-3':[(108.17,-.48),(110.58,.20),(108.19,-1.95),(109.23,-1.38),(110.66,-1.22),(109.78,-.39),(109.46,-1.30),(111.94,-.49)],
 'G-MAID':[(108.71,-12.28),(108.69,-14.06),(110.54,-11.97),(110.23,-13.60),(110.41,-12.63),(109.08,-13.11),(109.74,-12.44),(111.27,-11.48)]
}
ACCESS={
 'F-MASTER':[(111.67,-8.76),(113.14,-8.70),(117.21,-12.09),(113.45,-12.10)],
 'G-BEDROOM':[(112.32,-9.98),(113.36,-10.05),(114.62,-10.62),(113.48,-12.30)],
 'F-BEDROOM-2':[(110.77,-10.62),(109.60,-11.57),(111.15,-11.99),(108.73,-9.32)],
 'F-BEDROOM-3':[(111.59,-3.44),(111.65,-2.12),(111.18,-.81),(106.94,-1.50)],
 'G-MAID':[(107.58,-13.80),(108.78,-13.72),(110.91,-12.08),(108.65,-10.90)]
}

# Open only the leaves a visitor actually uses. Opening every adjacent
# bathroom and bedroom door simultaneously obstructs some dressing aisles.
DOORS={
 'F-MASTER':[['0whBkx5f5FpRgFR0PhBcbL'],['3gAZAQMjH8IRAoJD8j4Hs7'],['3gAZAQMjH8IRAoJD8j4Hs7','31QsM1vdn0G85cyjkUMNDd']],
 'G-BEDROOM':[['1$ZYqkIFDFWP_mxOZd3ZB5'],[],['1kzdFG3MP6phMTpZo8facI']],
 'F-BEDROOM-2':[['1q5R_hJzr5RAwWpf8bPlFV'],[],['19MSA0agP1kgjOlJoLCMLd']],
 'F-BEDROOM-3':[['0vkTkPWHfAtQLRoIkUR6zs'],[],['1iv2V3Wir9c8MC4kWp0VV0']],
 'G-MAID':[['1Nv4lT5n5BGvY10NYkNJMQ'],[],['1Nv4lT5n5BGvY10NYkNJMQ','2ggQWhUMT9ox3qz2c0vu0k']]
}
def review(page,rooms):
    metrics={}
    for room in rooms:
        name=room['id']
        x,y,z=room['location']
        angle=room['angle']
        def bed(px,py,pz):
            return [x+math.cos(angle)*px+math.sin(angle)*pz,y+py,z-math.sin(angle)*px+math.cos(angle)*pz]
        def at(pos,h):
            return [pos[0],y+h,pos[1]]
        a,b,c,d,e,f,closet,front=VIEWS[name]
        drawer=room['sides'][0]
        views=[
          ('01-day',at(a,1.54),bed(0,.93,-.70)),
          ('02-cross-room',at(b,1.49),bed(0,.92,-.52)),
          ('03-side',at(c,1.43),bed(0,.78,-.10)),
          ('04-overhead',bed(0,4.30,.20),bed(0,.14,.18)),
          ('05-headboard',at(d,1.28),bed(0,.94,-1.01)),
          ('06-textile',at(e,.99),bed(0,.63,.07)),
          ('07-art',at(f,1.63),bed(0,1.86,-1.03)),
          ('08-wardrobe',at(closet,1.42),at(front,1.16)),
          ('09-night',at(a,1.54),bed(0,.93,-.70)),
          ('10-bedside-night',at(d,1.13),bed(drawer,.73,-.73))
        ]
        if name=='F-MASTER':
            views.extend([
                ('11-sitting-area',at((115.63,-7.31),1.48),at((113.33,-5.62),.83)),
                ('12-walk-in',at((116.52,-10.72),1.50),at((117.48,-13.21),1.32))
            ])
        for label,eye,target in views:
            path=OUT/f'{name}-{label}.jpg'
            ok=page.evaluate('args=>window.__AutoMindsQA.bedroomView(...args)',[name,eye,target,'night' in label,'overhead' in label])
            assert ok,name
            frame=page.evaluate('window.__AutoMindsQA.bedroomFrame()')
            path.write_bytes(base64.b64decode(frame.pop('jpeg').split(',')[1]))
            metrics[path.stem]=frame
        print('Rendered',name,flush=True)
    metrics_file=OUT/'render-metrics.json'
    prior=json.loads(metrics_file.read_text()) if metrics_file.exists() else {}
    metrics_file.write_text(json.dumps({**prior,**metrics},indent=2))

def access(page,rooms):
    results={}
    for room in rooms:
        name=room['id'];approach,inside,closet,bath=ACCESS[name]
        level=3.3 if room['level']=='first' else 0
        targets=[dict(id=name+'-'+purpose,level=level,start=start,end=end)
                 for purpose,start,end in [('entry',approach,inside),('wardrobe',inside,closet),('bathroom',inside,bath)]]
        for t,doors in zip(targets,DOORS[name]):t['openDoors']=doors
        report=page.evaluate('t=>window.__AutoMindsQA.bedroomRoutes(t)',targets[:2] if name=='F-MASTER' else targets)
        if name=='F-MASTER':
            # The two inward-swinging suite doors share a vestibule. Walk to a
            # standing point clear of both sweeps, close the first, then open
            # the second. The grid endpoint must coincide across both legs.
            handoff=(115.51,-10.59)
            legs=[dict(id='suite-vestibule',level=level,start=inside,end=handoff,openDoors=DOORS[name][1]),
                  dict(id='vestibule-bath',level=level,start=handoff,end=bath,openDoors=[DOORS[name][2][1]])]
            segments=page.evaluate('t=>window.__AutoMindsQA.bedroomRoutes(t).routes',legs)
            continuous=all(r['ok'] for r in segments) and segments[0]['points'][-1]==segments[1]['points'][0]
            report['routes'].append(dict(id=name+'-bathroom',ok=continuous,legs=segments,
                reason='sequential door operation at shared vestibule standing point'))
            report['total']=len(report['routes'])
            report['passed']=sum(r['ok'] for r in report['routes'])
        results[name]=report
        print(name,[(r['id'],r['ok'],r.get('reason')) for r in report['routes']],flush=True)
    (OUT/'access.json').write_text(json.dumps(results,indent=2))
    return all(r['passed']==3 for r in results.values())

server=ThreadingHTTPServer(('127.0.0.1',0),partial(BuildHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':832,'height':544})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://fonts.googleapis.com/**',lambda route:route.abort())
    page.goto(f'http://127.0.0.1:{server.server_port}/actual-house.html?qa',wait_until='domcontentloaded')
    page.wait_for_function('window.__AutoMindsQA?.sceneStatus()?.loaded',timeout=180000)
    rooms=page.evaluate('window.__AutoMindsQA.bedroomReport()')
    assert len(rooms)==5 and all(r['wardrobes'] and r['suppressed'] for r in rooms),rooms
    (OUT/'installation.json').write_text(json.dumps(rooms,indent=2))
    # Exercise the same input handlers that drive the visible room controls.
    page.evaluate("""() => {
        const rows=[...document.querySelectorAll('#bedroomList .bedroomLighting')];
        const report=()=>window.__AutoMindsQA.bedroomReport();
        rows.forEach((row,i)=>{
            const lamps=report()[i].lamps;
            row.querySelectorAll('input[type=checkbox]').forEach((input,n)=>{
                input.click();
                if(report()[i].controls[lamps[n]])throw Error('Bedside switch failed');
                input.click();
            });
            const slider=row.querySelector('input[type=range]');
            for(const value of [35,80]){
                slider.value=value;slider.dispatchEvent(new Event('input'));
                if(report()[i].controls.ambient!==value/100)throw Error('Room dimmer failed');
            }
        });
    }""")
    if os.getenv('ACCESS_ONLY')=='1':page.evaluate("window.__AutoMindsQA.bedroomView('F-MASTER',[115,4.6,-8],[117,4.4,-7],false,false)")
    if os.getenv('ACCESS_ONLY')!='1':
        selected=os.getenv('REVIEW_ROOM')
        review(page,[r for r in rooms if r['id']==selected] if selected else rooms)
    if os.getenv('VIEWS_ONLY')!='1':assert access(page,rooms),'Inspect access.json for failed routes'
    assert not errors,errors
    browser.close()
