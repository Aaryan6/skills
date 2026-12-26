"""python compose.py film.json [--no-render]  -> menu, names, callouts, captions and sound over comp/assets/shot.mp4, then <film folder>/<name>.mp4 at -15 LUFS"""
import json, os, sys, shutil, subprocess, re, html
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', 'assets'); film = os.path.abspath(sys.argv[1]); D = os.path.dirname(film)+'/'; F = json.load(open(film, encoding='utf-8')); W, H = F.get('size', [1080, 1920]); C = D+'comp/'; os.makedirs(C+'assets', exist_ok=True); FPS = 30
CLI = os.path.expanduser('~/.claude/skills/hyperframes/scripts/plugin-cli.mjs'); HF = ['node', CLI] if os.path.exists(CLI) else [shutil.which('npx') or 'npx', '--yes', 'hyperframes@0.8.65']; HEX = {'red': '#ff4b2e', 'orange': '#ff9a2e', 'teal': '#45f0b8', 'green': '#7dff5a', 'purple': '#9b6bff', 'blue': '#4aa3ff', 'yellow': '#ffd23e'}
st = [0.]; [st.append(round(st[-1]+s['dur'], 4)) for s in F['shots']]; T = st[-1]; esc = html.escape; body, js, aud = [], [], []; snd = F.get('sound', {}); track = [10]
def put(src): n = os.path.basename(src); shutil.copy(src, C+'assets/'+n); return n
def audio(src, start, vol, dur=None, off=0):
    n = put(src); L = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src])); d = min(dur or L-off, L-off, T-start)
    if d > .05: track[0] += 1; aud.append(f'<audio id="a{track[0]}" src="assets/{n}" data-start="{start:.3f}" data-duration="{d:.3f}" data-media-start="{off}" data-volume="{vol}" data-track-index="{track[0]}"></audio>')
g_ = os.path.join(A, 'gsap.min.js')
if not os.path.exists(g_): import urllib.request; urllib.request.urlretrieve('https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js', g_)
put(g_); M = F.get('menu'); clip = f'class="clip" data-start="0" data-duration="{T}"'
if M:
    it = M['items']; n = len(it); seq = [s.get('menu') for s in F['shots']]; cur = seq[0] or 0; pos = n*8+cur; k0 = pos; step = [(0, pos, cur)]
    for i, m in enumerate(seq):
        if i and m is not None and m != cur: d = (m-cur) % n; d = d-n if d > n/2 else d; pos += d; cur = m; step.append((st[i], pos, cur))
    lo, hi = min(p for _, p, _ in step)-2, max(p for _, p, _ in step)+3; tiles = ''
    for p in range(lo, hi): ic = it[p % n]['icon']; tiles += f'<div class="tile" style="left:{(p-k0)*280+304}px"><img class="off" src="assets/icon-{ic}-off.png" alt=""><img class="on" id="on{p}" src="assets/icon-{ic}-on.png" alt=""></div>'
    fr = lambda j: f'<div class="fr" id="fr{j}" style="--c:{HEX.get(it[j].get("color", "teal"), "#45f0b8")}"></div>'
    body.append(f'<div id="menu" {clip} data-track-index="2" data-layout-allow-overflow data-layout-allow-overlap><div id="glass"><div class="rim" style="top:0"></div><div class="rim" style="bottom:0"></div></div>{"".join(fr(j) for j in range(n))}<div id="window"><div id="strip">{tiles}</div></div></div>')
    js.append(f'tl.set(".fr,.on",{{opacity:0}},0); tl.set("#fr{step[0][2]},#on{step[0][1]}",{{opacity:1}},0); tl.fromTo(".rim",{{x:-120}},{{x:120,duration:{T},ease:"sine.inOut"}},0);')
    for (_, p0, j0), (t, p, j) in zip(step, step[1:]): js.append(f'tl.to("#strip",{{x:{-(p-k0)*280},duration:.5,ease:"power3.inOut"}},{t-.12:.3f}); tl.to("#on{p0}",{{opacity:0,duration:.2}},{t-.12:.3f}); tl.to("#fr{j0}",{{opacity:0,duration:.25}},{t+.1:.3f}); tl.to("#on{p},#fr{j}",{{opacity:1,duration:.3}},{t+.2:.3f}); tl.fromTo("#fr{j}",{{scale:1.05}},{{scale:1,duration:.4,ease:"power2.out"}},{t+.25:.3f});'); audio(os.path.join(A, 'menu.wav'), max(0, t-.1), .35)
for i, s in enumerate(F['shots']):
    a, b = st[i], st[i+1]
    if s.get('name') and F.get('names', True):
        body.append(f'<div class="name clip" id="n{i}" data-start="{a}" data-duration="{s["dur"]}" data-track-index="3"><b>{esc(s["name"])}</b>'+(f'<span>{esc(s["note"])}</span>' if s.get('note') else '')+'</div>'); js.append(f'tl.fromTo("#n{i} > *",{{opacity:0,y:26}},{{opacity:1,y:0,duration:.4,stagger:.08,ease:"power3.out"}},{a+.15:.3f}); tl.to("#n{i} > *",{{opacity:0,duration:.2}},{b-.22:.3f});')
    for q, c in enumerate(s.get('callouts', [])):                              # {"joint": "kneeL", "text": "Knees out", "at": [0.6, 2.0], "offset": [190, -120]}
        tr = json.load(open(D+'out/tracks.json')); t0, t1 = c.get('at', [.3, s['dur']-.2]); ox, oy = c.get('offset', [190, -120]); e = f'c{i}_{q}'; f0 = round(a*FPS); fs = range(round(t0*FPS), min(round(t1*FPS), round(s['dur']*FPS)-1)+1, 2); g = [tr[f0+f][c['joint']] for f in fs]; al = 'left' if ox > 0 else 'right'
        body.append(f'<div id="{e}" class="clip call" data-start="{a+t0:.3f}" data-duration="{t1-t0:.3f}" data-track-index="{40+q}" data-layout-allow-overflow><svg width="1" height="1" overflow="visible"><line x1="0" y1="0" x2="{ox}" y2="{oy}" pathLength="1"/><circle r="9"/></svg><p style="{al}:{abs(ox)+14}px;top:{oy-30}px">{esc(c["text"])}</p></div>')
        js.append(f'tl.fromTo("#{e} line",{{strokeDashoffset:1}},{{strokeDashoffset:0,duration:.3,ease:"power2.out"}},{a+t0:.3f}); tl.fromTo("#{e} p",{{opacity:0}},{{opacity:1,duration:.25}},{a+t0+.2:.3f}); tl.to("#{e}",{{keyframes:{json.dumps([dict(x=x, y=y, duration=0 if k == 0 else 2/FPS, ease="none") for k, (x, y) in enumerate(g)])}}},{a+t0:.3f});')
    for t in s.get('hits', [k[0] for k, p in zip(s['keys'][1:], s['keys']) if k[1] != p[1]]):   # a soft whoosh under each movement, ends as the move ends
        prev = max([k[0] for k in s['keys'] if k[0] < t] or [0]); audio(os.path.join(A, 'whoosh.wav'), a+prev+(t-prev)*.25, .34)
if snd.get('words'):
    ws = json.load(open(os.path.join(D, snd['words']), encoding='utf-8')); g, buf = [], []
    for i, w in enumerate(ws):
        buf.append(w)
        if len(buf) == 4 or re.search(r'[.,?!]$', w['text']) or i == len(ws)-1: g.append(buf); buf = []
    for i, b in enumerate(g): a = b[0]['start']; e = min(T, g[i+1][0]['start'] if i+1 < len(g) else b[-1]['end']+.4); body.append(f'<div class="cap clip" id="k{i}" data-start="{a:.3f}" data-duration="{e-a:.3f}" data-track-index="5">'+' '.join(f'<i id="k{i}_{j}">{esc(w["text"])}</i>' for j, w in enumerate(b))+'</div>'); js += [f'tl.fromTo("#k{i}_{j}",{{opacity:.35}},{{opacity:1,duration:.1}},{w["start"]:.3f});' for j, w in enumerate(b)]
path = lambda p: p if os.path.isabs(p) else os.path.join(D, p)
if snd.get('voice'): audio(path(snd['voice']), 0, 1)
if snd.get('music'): audio(path(snd['music']), 0, snd.get('music_volume', .13 if snd.get('voice') else .42), T, snd.get('music_from', 0))
low = 'top:1500px' if not snd.get('words') else 'top:1340px'
open(C+'index.html', 'w', encoding='utf-8').write(f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width={W}, height={H}"><title>{esc(F.get("title", "film"))}</title><script src="assets/gsap.min.js"></script><style>
html,body{{margin:0;background:#0a0e11}} #root{{position:relative;width:{W}px;height:{H}px;overflow:hidden;background:#0a0e11;font-family:"Montserrat",sans-serif;color:#fff}} #shot{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
#shade{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,10,12,{.72 if M else 0}) 0%,rgba(6,10,12,{.38 if M else 0}) 20%,rgba(6,10,12,0) 40%),linear-gradient(0deg,rgba(4,7,9,.6) 0%,rgba(4,7,9,0) 34%)}}
#menu{{position:absolute;left:{(W-824)//2}px;top:224px;width:824px;height:218px}} #glass{{position:absolute;inset:0;border-radius:40px;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.018));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.10);overflow:hidden}} .rim{{position:absolute;left:90px;right:90px;height:2px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.75) 50%,rgba(255,255,255,0))}}
#window{{position:absolute;inset:0;border-radius:40px;overflow:hidden}} #strip{{position:absolute;left:0;top:0;height:218px}} .tile{{position:absolute;top:0;width:216px;height:218px;overflow:hidden;mask-image:linear-gradient(180deg,transparent 2%,#000 20%,#000 78%,transparent 99%),linear-gradient(90deg,transparent 0,#000 16%,#000 84%,transparent 100%);mask-composite:intersect}} .tile img{{position:absolute;left:50%;width:236px;margin-left:-118px;top:-34px}} .off{{filter:grayscale(1) brightness(.62) contrast(1.05)}}
.fr{{position:absolute;left:304px;top:-26px;width:216px;height:270px;box-sizing:border-box;border-radius:30px;border:4px solid var(--c);background:color-mix(in srgb,var(--c) 9%,transparent);box-shadow:inset 0 0 34px color-mix(in srgb,var(--c) 30%,transparent),0 0 70px 14px color-mix(in srgb,var(--c) 34%,transparent),0 0 170px 50px color-mix(in srgb,var(--c) 14%,transparent)}}
.name{{position:absolute;left:90px;right:90px;{low};text-align:center}} .name b{{display:block;font-weight:700;font-size:76px;letter-spacing:-.02em;line-height:1.05}} .name span{{display:block;margin-top:16px;font-weight:500;font-size:38px;color:#b9c4cc}} .cap{{position:absolute;left:100px;right:100px;top:1500px;text-align:center;font-weight:700;font-size:62px;line-height:1.15;text-shadow:0 3px 18px rgba(0,0,0,.6)}} .cap i{{font-style:normal}}
.call{{position:absolute;left:0;top:0;width:1px;height:1px}} .call svg{{position:absolute;left:0;top:0;overflow:visible}} .call line{{stroke:#fff;stroke-width:3;stroke-dasharray:1}} .call circle{{fill:#fff}} .call p{{position:absolute;margin:0;white-space:nowrap;font-weight:600;font-size:42px;line-height:60px;text-shadow:0 2px 14px rgba(0,0,0,.7)}}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{T}" data-width="{W}" data-height="{H}"><video id="shot" class="clip" src="assets/shot.mp4" data-start="0" data-duration="{T}" data-track-index="0" muted playsinline></video><div id="shade" {clip} data-track-index="1"></div>
{chr(10).join(body)}
{chr(10).join(aud)}
</div><script>const tl=gsap.timeline({{paused:true}});
{chr(10).join(js)}
window.__timelines=window.__timelines||{{}};window.__timelines["main"]=tl;</script></body></html>''')
print('comp written,', T, 's')
if '--no-render' in sys.argv: sys.exit()
raw = D+'out/raw.mp4'; subprocess.run([*HF, 'render', '-o', raw], cwd=C, check=True); out = D+re.sub(r'\W+', '-', F.get('title', 'film').lower()).strip('-')+'.mp4'
if not aud: shutil.copy(raw, out)
else:
    g = 0
    for _ in range(3): e = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', f'volume={g}dB,alimiter=limit=0.84:level=false,ebur128', '-f', 'null', '-'], capture_output=True, text=True, errors='ignore').stderr; g += -15-float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-c:v', 'copy', '-af', f'volume={g:.2f}dB,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', out], check=True)
print('done', out)
