import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildScene, drawThumb, H, hueMatrix, sceneInput, TH, thumbInput, TW, W } from '../shared/scenes.js';
import { api, assetUrl, backgroundUrl } from './api.js';

const fontReady = document.fonts.load('40px BV', 'Đố vui');
let audio; const buffers = new Map();
const audioContext = () => (audio ??= new AudioContext());
const loadSound = url => { if (!buffers.has(url)) buffers.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(b => audioContext().decodeAudioData(b)).catch(() => { buffers.delete(url); return null; })); return buffers.get(url); };

/** Recolours its child background exactly like the renderer does. */
export function Tint({ hue, sat = 1, children }) {
  const id = `hue-${hue}-${Math.round(sat * 100)}`;
  return <><svg width="0" height="0" aria-hidden="true" className="defs"><filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values={[...hueMatrix(hue, sat).map(r => [...r, 0, 0]), [0, 0, 0, 1, 0]].flat().join(' ')} /></filter></svg>{children({ filter: hue || sat !== 1 ? `url(#${id})` : 'none' })}</>;
}

function useImages(id, refs) {
  const [images, setImages] = useState({}), key = JSON.stringify(refs);
  useEffect(() => {
    let live = true;
    Promise.all(Object.entries(JSON.parse(key)).filter(e => e[1]).map(async ([k, a]) => { const im = new Image(); im.src = assetUrl(id, a); await im.decode().catch(() => {}); return [k, im.naturalWidth ? im : null]; }))
      .then(all => live && setImages(Object.fromEntries(all.filter(e => e[1]))));
    return () => { live = false; };
  }, [id, key]);
  return images;
}

/** Voice clips for the current lines; generated half a second after the last edit, and again after the voice sources changed. */
function useVoice(voice, say, version) {
  const key = JSON.stringify([voice, say, version]), [state, setState] = useState({ key: null, lines: {} });
  useEffect(() => {
    let live = true, timer;
    const load = wait => { timer = setTimeout(() => { const [v, lines] = JSON.parse(key); api.tts(v, lines).then(r => live && setState({ key, lines: r.lines }), e => { if (!live) return; setState({ key, lines: {}, error: e.message, setup: e.setup }); if (!e.status) load(3000); /* the server is away */ }); }, wait); };
    load(500); return () => { live = false; clearTimeout(timer); };
  }, [key]);
  return state.key === key ? { ...state, ready: true } : { lines: {}, ready: false };
}

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function ScenePreview({ project, sceneId, meta, busy, onRender, onVoices }) {
  const input = useMemo(() => sceneInput(project, sceneId), [project, sceneId]), inputKey = JSON.stringify(input);
  const voice = useVoice(project.voice, input.say, meta.version), images = useImages(project.id, input.images), tr = project.media.transition ?? meta.transition;
  const durKey = JSON.stringify(Object.fromEntries(Object.entries(voice.lines).map(([k, v]) => [k, v.duration])));
  const scene = useMemo(() => buildScene(JSON.parse(inputKey), JSON.parse(durKey), { inSec: tr.inSec, outSec: tr.outSec }), [inputKey, durKey, tr.inSec, tr.outSec]);
  const factClip=useRef(null), clueClip=useRef(null);
  const canvas = useRef(null), now = useRef(null), shown = useRef(0), player = useRef(null), [time, setTimeState] = useState(0), [playing, setPlaying] = useState(false);

  // skipping no-op updates matters: one per keystroke makes React give up during fast typing
  const setTime = useCallback(t => { if (t !== shown.current) { shown.current = t; setTimeState(t); } }, []);
  const syncClip=useCallback(t=>{
    function sync(clip,start,end){
      if(!clip) return;
      clip.hidden=t<start || t>=end;
      if(clip.hidden || !player.current) clip.pause();
      if(clip.hidden || !Number.isFinite(clip.duration) || !clip.duration) return;
      const target=(t-start)%clip.duration;
      if(Math.abs(clip.currentTime-target)>(player.current ? .15 : .01)) clip.currentTime=target;
      if(player.current && clip.paused) clip.play().catch(()=>{});
    }
    sync(clueClip.current,0,input.images.answer?scene.marks.reveal:scene.marks.fact??scene.end);
    sync(factClip.current,scene.marks.fact,scene.end);
  },[scene,!!input.images.answer]);
  const paint = useCallback(t => {
    syncClip(t);
    const x = canvas.current?.getContext('2d'); if (!x) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.scale(x.canvas.width / W, x.canvas.height / H); x.save(); scene.draw(x, t, images); x.restore();
  }, [scene, images, syncClip]);
  const stop = useCallback(() => { factClip.current?.pause(); clueClip.current?.pause(); const p = player.current; player.current = null; if (p) { cancelAnimationFrame(p.raf); p.sources.forEach(s => { try { s.stop(); } catch { /* already ended */ } }); } setPlaying(false); }, []);
  const seek = useCallback(t => { stop(); now.current = t; setTime(t); paint(t); }, [paint, stop, setTime]);

  useEffect(() => { stop(); now.current = null; }, [sceneId, stop]);
  useEffect(() => stop, [stop]);
  useEffect(() => { // redraw after any edit; a newly opened scene starts on its most telling frame
    if (player.current) stop();
    const t = Math.min(now.current ?? scene.marks.poster ?? 0, scene.end - .05); now.current = t; setTime(t);
    let live = true; paint(t); fontReady.then(() => live && paint(t)); return () => { live = false; };
  }, [scene, images, paint, stop, setTime]);

  const play = async () => {
    const ctx = audioContext(); const me = { sources: [], raf: 0 }; player.current = me; setPlaying(true); await ctx.resume();
    const from = now.current >= scene.end - .1 || now.current === scene.marks.poster ? 0 : now.current;
    const clips = await Promise.all(scene.cues.map(async c => { const [kind, name] = c.src.split(':'), url = kind === 'sfx' ? `/assets/sfx/${name}.wav` : voice.lines[name]?.url; return url ? { at: c.at, buf: await loadSound(url) } : null; }));
    if (player.current !== me) return;
    const start = ctx.currentTime + .06 - from;
    for (const c of clips) if (c?.buf && c.at + c.buf.duration > from) { const s = ctx.createBufferSource(); s.buffer = c.buf; s.connect(ctx.destination); s.start(Math.max(ctx.currentTime, start + c.at), Math.max(0, from - c.at)); me.sources.push(s); }
    let last = 0;
    const tick = ts => {
      if (player.current !== me) return; const t = Math.max(from, ctx.currentTime - start);
      if (t >= scene.end) { stop(); now.current = scene.end - .05; setTime(now.current); return; }
      now.current = t; paint(t); if (ts - last > 90) { last = ts; setTime(t); } me.raf = requestAnimationFrame(tick);
    };
    me.raf = requestAnimationFrame(tick);
  };

  return (
    <section className="preview" aria-label="Xem trước">
      <div className="stage">
        <Tint hue={scene.hue}>{style => <video key={backgroundUrl(project, 'bg.mp4')} src={backgroundUrl(project, 'bg.mp4')} style={style} autoPlay loop muted playsInline aria-hidden="true" />}</Tint>
        {input.clip && <video key={input.clip} ref={clueClip} src={assetUrl(project.id,{file:input.clip})}
          style={{top:'19.444444%',left:'20%',width:'60%',height:'60%',objectFit:'contain',background:'#091332'}}
          preload="auto" muted loop playsInline onLoadedMetadata={()=>syncClip(shown.current)} aria-hidden="true"/>}
        {input.fact?.video && <video key={input.fact.video} ref={factClip} src={assetUrl(project.id,{file:input.fact.video})}
          style={{height:'72.222222%',objectFit:'contain',background:'#091332'}} preload="auto" muted loop playsInline
          onLoadedMetadata={()=>syncClip(shown.current)} aria-hidden="true"/>}
        <canvas ref={canvas} width={1280} height={720} />
      </div>
      <div className="transport">
        <button className="play" onClick={() => (playing ? stop() : play())} disabled={!voice.ready && !playing}>{playing ? 'Dừng' : voice.ready ? 'Phát' : 'Đang tạo giọng…'}</button>
        <input type="range" min={0} max={scene.end} step={0.01} value={Math.min(time, scene.end)} onChange={e => seek(+e.target.value)} aria-label="Vị trí trong cảnh" />
        <span className="time">{clock(time)} / {clock(scene.end)}</span>
      </div>
      <div className="jumps">
        {scene.marks.reveal && <><button className="ghost" onClick={() => seek(scene.marks.poster)}>Lúc hỏi</button><button className="ghost" onClick={() => seek(scene.marks.complete ?? scene.marks.reveal + 1)}>Lúc hiện đáp án</button></>}
        {scene.marks.fact!=null && <button className="ghost" onClick={()=>seek(scene.marks.fact+.05)}>Kiến thức</button>}
        <button className="ghost" onClick={onRender} disabled={busy}>Dựng thử cảnh này</button>
        <span className="hint">Chuyển cảnh và nhạc nền chỉ có trong video dựng ra.</span>
      </div>
      {voice.error && <p className="error" role="alert">{voice.error}{voice.setup && <> <button className="link" onClick={onVoices}>Cấu hình giọng đọc</button></>}</p>}
    </section>
  );
}

export function ThumbPreview({ project }) {
  const input = useMemo(() => thumbInput(project), [project]), images = useImages(project.id, input.images), canvas = useRef(null);
  useEffect(() => {
    let live = true; const paint = () => { const x = canvas.current?.getContext('2d'); if (!x || !live) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, TW, TH); drawThumb(x, input, images); };
    paint(); fontReady.then(paint); return () => { live = false; };
  }, [input, images]);
  return (
    <section className="preview" aria-label="Xem trước thumbnail">
      <div className="stage"><Tint hue={input.hue} sat={1.2}>{style => <img src={backgroundUrl(project, 'still.jpg')} alt="" style={style} />}</Tint><canvas ref={canvas} width={TW} height={TH} /></div>
      <div className="small-thumb"><div className="stage"><Tint hue={input.hue} sat={1.2}>{style => <img src={backgroundUrl(project, 'still.jpg')} alt="" style={style} />}</Tint><MirrorCanvas source={canvas} deps={[input, images]} /></div><span className="hint">Cỡ nhỏ như trên điện thoại. Chữ vẫn phải đọc được ở cỡ này.</span></div>
    </section>
  );
}

function MirrorCanvas({ source, deps }) {
  const c = useRef(null);
  useEffect(() => { const copy = () => { const x = c.current?.getContext('2d'); if (!x || !source.current) return; x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, 336, 189); x.drawImage(source.current, 0, 0, 336, 189); }; copy(); fontReady.then(() => requestAnimationFrame(copy)); }, deps); // eslint-disable-line
  return <canvas ref={c} width={336} height={189} />;
}
