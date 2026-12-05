#!/usr/bin/env python3
"""Assemble actual room renders only; no overhead views or artificial night grading."""
import json, subprocess as sp, pathlib, concurrent.futures as cf, math
out=pathlib.Path('cinematic-output')
manifest=json.loads((out/'room-captures.json').read_text())
shots=manifest['shots']
assert len(shots)==50 and len({s['id'] for s in shots})==25
assert all(s['sectionEnabled']==False and s['night']==bool(i%2) and s['id']==shots[i-i%2]['id'] for i,s in enumerate(shots))
work=out/'clips';work.mkdir(exist_ok=True)
W,H,FPS=1600,900,24
duration=5.5; n=round(duration*FPS)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def encode(item):
 i,s=item
 label=work/f'label-{i:02d}.txt'
 label.write_text(f"{'GROUND FLOOR' if s['level']=='ground' else 'FIRST FLOOR'}   /   {'NIGHT' if s['night'] else 'DAYLIGHT'}\n{s['title']}",encoding='utf-8')
 clip=work/f'clip-{i:02d}.mp4'
 # Identical day/night framing and modest optical-style zoom in both.
 f=f"scale=3200:1800:flags=lanczos,zoompan=z='1+0.045*(0.5-0.5*cos(PI*on/{n-1}))':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s={W}x{H}:fps={FPS},setsar=1,drawtext=fontfile={font}:textfile={label}:fontsize=29:fontcolor=white:line_spacing=9:x=44:y=h-th-46:box=1:boxcolor=black@0.55:boxborderw=15,fade=t=in:st=0:d=0.25,fade=t=out:st={duration-.25}:d=0.25"
 sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(out/s['file']),'-vf',f,'-frames:v',str(n),'-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','-pix_fmt','yuv420p',str(clip)],check=True)
 print('ENCODED',s['file'],flush=True)
 return clip
with cf.ThreadPoolExecutor(max_workers=2) as pool:
 clips=list(pool.map(encode,enumerate(shots)))
concat=work/'concat.txt';concat.write_text(''.join(f"file '{p.resolve()}'\n" for p in clips))
video=out/'AutoMinds-Spaces-All-Rooms-Day-Night.mp4'
sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(concat),'-c:v','copy','-movflags','+faststart',str(video)],check=True)
sp.run(['ffmpeg','-v','error','-i',str(video),'-f','null','-'],check=True)
meta=sp.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(video)],text=True)
(out/'video-verification.json').write_text(meta)
print('COMPLETE',video,video.stat().st_size,flush=True)
