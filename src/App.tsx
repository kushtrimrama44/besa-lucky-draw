import React,{useEffect,useState,useRef} from 'react';
import QRCode from 'qrcode';
import {api,media,signedSong} from './backend';
type Gift={id:number,title:string,image:string,awardedTo:number|null};
type Song={id:string,title:string,key:string};
type History={id:number,correct:boolean|null,giftId:number|null,songKey?:string};
type State={generation:number,open:boolean,phase:string,selected:number|null,started:number,drawPool:number[],giftPool:number[],giftWinner:number|null,history:History[],gifts:Gift[],songs:Song[],total:number,available:number[],playerId:number|null,admin:boolean,currentSong?:string|null,songsRemaining?:number};
const colors=['#cf2545','#1669d8','#ed9b0a','#1a9f72','#7d38c2','#f05232','#1e9bc5','#c23d8e','#d39a12','#4a56b9','#15956c','#b92e4e'];
const SPIN_MS=6200;
const DUR=7800;
function Logo(){return <div className="brand"><img className="brand-icon official-logo" src={import.meta.env.BASE_URL+"besa-security.webp"} alt="Besa Security"/><div><b>BESA <span>SECURITY</span></b><small>FESTA E FUNDVITIT</small></div></div>}
function GiftIcon(){return <div className="gift-icon" aria-hidden>🎁</div>}
function Wheel({items,labels,images,target,started}:{items:number[],labels?:string[],images?:string[],target:number|null,started:number}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [rotation,setRotation]=useState(0);
 const [landed,setLanded]=useState(false);
 const ids=items;
 const key=JSON.stringify([ids,labels||[],images||[]]);
 const index=items.indexOf(target??-1);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;
  const pics:(HTMLImageElement|null)[]=[];
  let disposed=false;
  function draw(){
   if(disposed||!ctx||!c)return;
   const W=1200,C=600,R=535,n=ids.length,arc=n?2*Math.PI/n:0;
   c.width=W;c.height=W;ctx.clearRect(0,0,W,W);
   const circle=(r:number,fill:string|CanvasGradient,stroke?:string,line=1)=>{ctx.beginPath();ctx.arc(C,C,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}};
   const rim=ctx.createLinearGradient(100,0,1100,1200);rim.addColorStop(0,'#fff3bd');rim.addColorStop(.25,'#ac6719');rim.addColorStop(.48,'#ffe195');rim.addColorStop(.72,'#9c5812');rim.addColorStop(1,'#fff1bb');
   circle(594,'#2b180e','#ffdc82',6);circle(581,rim,'#a26922',5);circle(556,'#301b17','#fff1b0',5);
   if(!n)circle(R,'#101e36','#eac477',4);
   for(let i=0;i<n;i++){
    const start=-Math.PI/2-arc/2+i*arc,end=start+arc;
    ctx.beginPath();ctx.moveTo(C,C);ctx.arc(C,C,R,start,end);ctx.closePath();
    const grad=ctx.createRadialGradient(C,C,60,C,C,R);grad.addColorStop(0,'#101d36');grad.addColorStop(.34,colors[i%colors.length]);grad.addColorStop(1,colors[i%colors.length]);ctx.fillStyle=grad;ctx.fill();
    ctx.strokeStyle='rgba(255,235,184,.84)';ctx.lineWidth=n>60?1.1:n>25?2:4;ctx.stroke();
    const ang=start+arc/2,label=labels?.[i]||String(ids[i]);
    ctx.save();ctx.translate(C,C);ctx.rotate(ang);
    ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineJoin='round';ctx.textBaseline='middle';
    if(labels){
      const img=pics[i], photoX=403;
      // Larger photos stay entirely inside their equal-sized gift sectors.
      const r=Math.min(122,Math.floor(photoX*Math.sin(Math.min(Math.PI/2,arc/2)))-9);
      ctx.save();ctx.beginPath();ctx.arc(photoX,0,r,0,Math.PI*2);ctx.clip();ctx.fillStyle='#fff';ctx.fill();
      if(img&&img.complete&&img.naturalWidth){
        const size=2*r-14,scale=Math.min(size/img.naturalWidth,size/img.naturalHeight);
        ctx.drawImage(img,photoX-img.naturalWidth*scale/2,-img.naturalHeight*scale/2,img.naturalWidth*scale,img.naturalHeight*scale);
      }else{ctx.font='100px Arial';ctx.textAlign='center';ctx.fillText('🎁',photoX,0)}
      ctx.restore();ctx.beginPath();ctx.arc(photoX,0,r,0,Math.PI*2);ctx.strokeStyle='#ffe5a1';ctx.lineWidth=5;ctx.stroke();
      // Tangential names leave the outer portion of the sector for the photo.
      ctx.translate(235,0);ctx.rotate(Math.PI/2);ctx.font='900 37px Arial';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.62)';ctx.lineWidth=5;
      const words=label.trim().split(/\s+/);let lines=[label];if(label.length>15&&words.length>1){const midpoint=Math.ceil(words.length/2);lines=[words.slice(0,midpoint).join(' '),words.slice(midpoint).join(' ')]}
      const maxText=Math.min(370,2*215*Math.sin(Math.min(Math.PI/2,arc/2))-15);
      lines.forEach((line,j)=>{const y=(j-(lines.length-1)/2)*42;const text=line.length>30?line.slice(0,28)+'…':line;ctx.strokeText(text,0,y,maxText);ctx.fillText(text,0,y,maxText)});
    }else{
      const font=Math.min(108,Math.max(10,Math.floor(arc*430*.9)));ctx.font='900 '+font+'px Arial';ctx.textAlign='right';ctx.lineWidth=font>40?5:2;ctx.strokeText(label,495,0,365);ctx.fillText(label,495,0,365);
    }
    ctx.restore()
   }
   ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.strokeStyle='#ffe6a0';ctx.lineWidth=7;ctx.stroke();
   for(let i=0;i<48;i++){const a=i*Math.PI*2/48,x=C+568*Math.cos(a),y=C+568*Math.sin(a);ctx.beginPath();ctx.arc(x,y,8.3,0,Math.PI*2);ctx.shadowColor=i%2?'#ffbd3b':'#fff0b0';ctx.shadowBlur=15;ctx.fillStyle=i%2?'#ffcc65':'#fff8c9';ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#714417';ctx.lineWidth=1.3;ctx.stroke()}
  }
  (images||[]).forEach((src,i)=>{if(!src)return;const img=new Image();pics[i]=img;img.onload=draw;img.onerror=draw;img.src=src});
  draw();return()=>{disposed=true;pics.forEach(p=>{if(p){p.onload=null;p.onerror=null}})};
 },[key]);
 useEffect(()=>{
  if(index<0||!started){setRotation(0);setLanded(false);return}
  let id=0;const end=360*6-index*360/items.length;
  function animate(){const t=Math.max(0,Math.min(1,(Date.now()-started)/SPIN_MS));const ease=1-Math.pow(1-t,3.2);setRotation(end*ease);setLanded(t===1);if(t<1)id=requestAnimationFrame(animate)}
  animate();return()=>cancelAnimationFrame(id)
 },[index,started,key]);
 return <div className={'wheel-wrap fortune-wheel'+(landed?' wheel-landed':'')}><div className="wheel-pointer"/><canvas ref={canvas} aria-label={labels?'SPIN i dhuratave':'SPIN i pjesëmarrësve'} style={{transform:'rotate('+rotation+'deg)'}}/><div className="wheel-hub"><span>{landed&&!labels?String(target):'SPIN'}</span></div></div>
}
function Status({s}:{s:State}){return <div className="stats"><div><span>Pjesëmarrës</span><strong>{s.total}</strong></div><div><span>Në short</span><strong>{s.available.length}</strong></div><div><span>Dhurata të mbetura</span><strong>{s.gifts.filter(g=>g.awardedTo===null).length}<small>/{s.gifts.length}</small></strong></div></div>}
function QR(){
 const [qr,setQr]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const u=new URL(location.href);u.search='?join=1';u.hash='';QRCode.toDataURL(u.href,{width:1200,margin:4,errorCorrectionLevel:'M'}).then(setQr).catch(()=>setQr(''))},[]);
 function openQR(){if(qr)dialog.current?.showModal()}
 return <div className="qr-card">
   <h3>Skano & merr numrin</h3>
   <button className="qr-code qr-expand" onClick={openQR} disabled={!qr} aria-label="Zmadho QR-në">{qr?<img src={qr} alt="Skano QR për t'u regjistruar"/>:<span>Duke krijuar QR...</span>}</button>
   <div className="qr-actions"><a className="button secondary" href="?join=1">Bashkohu në lojë</a><button className="secondary" disabled={!qr} onClick={openQR}>Zmadho QR</button></div>
   <dialog ref={dialog} className="qr-fullscreen" aria-labelledby="qr-fullscreen-title">
     <div className="qr-fullscreen-content"><button className="secondary qr-close" onClick={()=>dialog.current?.close()} aria-label="Mbyll QR-në">× Mbyll</button><h2 id="qr-fullscreen-title">Skano & merr numrin</h2>{qr&&<img className="qr-large-image" src={qr} alt="QR për regjistrim në BESA Lucky Draw"/>}<a href="?join=1" className="button secondary">Bashkohu në lojë</a></div>
   </dialog>
 </div>
}

// SPIN may prepare the audio, but only the explicit PLAY action grants
// permission to start playback for the active round.
type MusicStatus='idle'|'locked'|'loading'|'ready'|'playing'|'ended'|'error';
function useWallMusic(song:string|null,round:string,canPlay:boolean){
  const context=useRef<AudioContext|null>(null);
  const source=useRef<AudioBufferSourceNode|null>(null);
  const [engine,setEngine]=useState<AudioContext|null>(null);
  const [unlocked,setUnlocked]=useState(false);
  const [revision,setRevision]=useState(0);
  const [decoded,setDecoded]=useState<{round:string,song:string,buffer:AudioBuffer}|null>(null);
  const [status,setStatus]=useState<MusicStatus>('idle');
  function stop(){
    const node=source.current; source.current=null;
    if(node){node.onended=null;try{node.stop()}catch{}node.disconnect()}
  }
  function unlock(){
    try{
      const AudioClass=window.AudioContext || (window as any).webkitAudioContext;
      if(!AudioClass){setStatus('error');return}
      const c=context.current??new AudioClass();
      context.current=c;setEngine(c);
      if(c.state==='running'){setUnlocked(true);return}
      c.resume().then(()=>setUnlocked(c.state==='running')).catch(()=>{setUnlocked(false);setStatus('locked')});
    }catch{setStatus('error')}
  }
  function retry(){unlock();setRevision(v=>v+1)}
  useEffect(()=>{
    stop();setDecoded(null);
    if(!song){setStatus('idle');return}
    if(!engine||!unlocked){setStatus('locked');return}
    const controller=new AbortController();let live=true;
    setStatus('loading');
    (async()=>{
      try{
        const url=await signedSong(song);
        if(!live)return;
        const response=await fetch(url,{signal:controller.signal});
        if(!response.ok)throw Error('MP3 nuk u ngarkua.');
        const buffer=await engine.decodeAudioData(await response.arrayBuffer());
        if(live){setDecoded({round,song,buffer});setStatus('ready')}
      }catch{if(live)setStatus('error')}
    })();
    return()=>{live=false;controller.abort();stop()};
  },[song,round,engine,unlocked,revision]);
  useEffect(()=>{
    if(!song||!canPlay||!decoded||decoded.round!==round||decoded.song!==song||!engine)return;
    if(engine.state!=='running'){setUnlocked(false);setStatus('locked');return}
    const node=engine.createBufferSource();
    try{
      node.buffer=decoded.buffer;node.connect(engine.destination);source.current=node;
      node.onended=()=>{if(source.current===node){source.current=null;node.disconnect();setStatus('ended')}};
      node.start();setStatus('playing');
    }catch{stop();setStatus('error')}
    return()=>{if(source.current===node)stop()};
  },[canPlay,decoded,round,song,engine]);
  useEffect(()=>()=>{stop();context.current?.close().catch(()=>{})},[]);
  return {status,unlock,retry,stop};
}


// The key on GiftCelebration is the winning round, so repeated state polling
// cannot restart the animation; a subsequent winner gets a new celebration.
function GiftCelebration(){
 const [active,setActive]=useState(true);
 const [particles]=useState(()=>{
   const shades=['#f8d47d','#f2b632','#f74454','#ffffff','#35d5a4','#3697ff','#ea63b9','#f88c38'];
   const rain=Array.from({length:116},(_,i)=>{
     const size=8+Math.random()*11;
     return {type:'rain',style:{left:Math.random()*100+'%',width:size+'px',height:(size*(.7+Math.random()*.9))+'px',backgroundColor:shades[i%shades.length],borderRadius:i%5===0?'50%':'2px',animationDelay:(Math.random()*2.4)+'s',animationDuration:(3.8+Math.random()*3.0)+'s','--drift':(Math.random()-.5)*32+'vw','--turn':(Math.random()-.5)*1700+'deg'} as React.CSSProperties};
   });
   const burst=Array.from({length:64},(_,i)=>{
     const direction=i%2===0?1:-1;
     const distance=14+Math.random()*62;const size=8+Math.random()*10;
     return {type:'burst',style:{left:direction===1?'3%':'97%',width:size+'px',height:(size*(.8+Math.random()))+'px',backgroundColor:shades[i%shades.length],borderRadius:i%4===0?'50%':'2px',animationDelay:Math.random()*.35+'s',animationDuration:(3+Math.random()*2.7)+'s','--launch-x':direction*distance*.72+'vw','--launch-y':-(35+Math.random()*55)+'vh','--end-x':direction*distance+'vw','--turn':(Math.random()-.5)*1500+'deg'} as React.CSSProperties};
   });
   return [...rain,...burst];
 });
 useEffect(()=>{const timer=setTimeout(()=>setActive(false),9500);return()=>clearTimeout(timer)},[]);
 if(!active)return null;
 return <div className="gift-celebration" aria-hidden="true">{particles.map((p,i)=><i key={i} className={'celebration-'+p.type} style={p.style}/>)}</div>
}

function Stage({s,clock,refresh}:{s:State,clock:number,refresh:()=>Promise<unknown>}){const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const pending=useRef(false);const resetDialog=useRef<HTMLDialogElement>(null);const [keepIds,setKeepIds]=useState(false);function openReset(){setNotice('');setKeepIds(false);resetDialog.current?.showModal()}async function action(path:string,body:any={}){if(pending.current||!s.admin)return;pending.current=true;setBusy(true);setNotice('');try{await api(path,body);await refresh();if(path==='reset')resetDialog.current?.close()}catch(e:any){setNotice(e.message||'Veprimi nuk u krye.')}finally{pending.current=false;setBusy(false)}}const spin=s.started>0&&clock-s.started<DUR;const gifts=s.gifts.filter(g=>g.awardedTo===null);const complete=gifts.length===0&&s.phase==='draw';const won=s.gifts.find(g=>g.id===s.giftWinner);const pool=s.giftPool.length?s.giftPool:gifts.map(g=>g.id);const wonNow=s.phase==='won'&&!spin;
const remaining=s.songsRemaining??s.songs.length;
const round=s.generation+':'+s.selected+':'+s.started;
const [requestedRound,setRequestedRound]=useState<string|null>(null);
const playRequested=requestedRound===round;
const canPlay=s.admin&&s.phase==='song'&&!spin&&playRequested;
const music=useWallMusic(s.admin&&s.phase==='song'?s.currentSong??null:null,round,canPlay);
function spinPlayer(){setRequestedRound(null);music.unlock();void action('spin')}
function playSong(){
  if(!s.admin||s.phase!=='song'||spin||busy)return;
  setRequestedRound(round);
  if(music.status==='ended'||music.status==='error'||music.status==='locked')music.retry();
  else music.unlock();
  if(!s.currentSong)void action('prepare-song');
}
function answer(correct:boolean){setRequestedRound(null);music.stop();void action('answer',{correct})}
return <main className="stage"><div className="stage-head"><div><div className="eyebrow">BESA LUCKY DRAW</div><div className="stage-heading-title"><h1>{s.phase==='song'&&!spin?'Guess the Song':s.phase==='gift'||s.phase==='won'?'SPIN':s.phase==='miss'?'Faleminderit për lojën':complete?(s.gifts.length?'Loja përfundoi':'Nuk ka dhurata'):'SPIN'}</h1>{s.admin&&((s.phase==='draw'&&!complete)?<button className="wall-action" disabled={busy||!s.available.length||remaining===0} onClick={spinPlayer}>SPIN</button>:s.phase==='gift'?<button className="wall-action" disabled={busy||!gifts.length} onClick={()=>action('gift-spin')}>SPIN · Dhurata</button>:s.phase==='miss'||wonNow?<button className="wall-action" disabled={busy} onClick={()=>action('next')}>Raundi tjetër</button>:null)}</div></div><Status s={s}/></div>{notice&&<div className="wall-action-error" role="alert">{notice}</div>}
{s.admin&&s.phase==='draw'&&!complete&&remaining===0&&<div className="wall-action-error">Nuk ka këngë të mbetura. Ngarko MP3 në <a href="?admin=1">panelin e administratorit</a>.</div>}
<div className="stage-body">{s.phase==='draw'&&!complete?<><section className="stage-wheel panel"><Wheel items={s.available} target={null} started={0}/><div className="stage-caption">{s.available.length?s.available.length+' numra në SPIN':s.total?'Të gjithë pjesëmarrësit kanë luajtur':'Në pritje të pjesëmarrësve'}</div></section><aside className="stage-aside"><QR/><div className="panel mini"><div className="eyebrow">NUMRAT NË SPIN</div><div className="number-list">{s.available.length?s.available.map(n=><span key={n}>{n}</span>):<p>{s.total?"Të gjithë pjesëmarrësit kanë luajtur.":"Ende nuk ka pjesëmarrës."}</p>}</div></div></aside></>:s.phase==='song'&&spin?<section className="focus spin-focus panel"><Wheel items={s.drawPool} target={s.selected} started={s.started}/><h2>{clock-s.started>=SPIN_MS?'Numri fitues: #'+s.selected:'Duke rrotulluar...'}</h2></section>:s.phase==='song'?<section className="focus song-stage panel"><div className="selected-label">Pjesëmarrësi i përzgjedhur</div><strong className="hero-number">#{s.selected}</strong><div className="sound-bars">{Array.from({length:18},(_,i)=><i key={i} style={{animationDelay:(i%7)*.1+'s',height:30+(i*23%85)+'px'}}/>)}</div><h2>Gjeje këngën!</h2>{s.admin&&<><div className="wall-music-controls" aria-live="polite">{!playRequested||!s.currentSong||music.status==='ended'||music.status==='error'||music.status==='locked'?<button className="wall-play" disabled={busy||(!s.currentSong&&remaining===0)} onClick={playSong}>▶ PLAY</button>:music.status==='playing'?<span className="music-playing">♫ Muzika po luhet</span>:<span>Duke ngarkuar muzikën...</span>}</div><div className="wall-answer-actions"><button className="confirm" disabled={busy} onClick={()=>answer(true)}>CONFIRM · E saktë</button><button className="wall-incorrect" disabled={busy} onClick={()=>answer(false)}>E pasaktë</button></div></>}</section>:s.phase==='gift'||s.phase==='won'&&spin?<section className="focus spin-focus gift-spin-focus panel"><div className="selected-label">Pjesëmarrësi #{s.selected} · Përgjigje e saktë!</div><Wheel items={pool} labels={pool.map(id=>s.gifts.find(g=>g.id===id)?.title||'Dhurata '+id)} images={pool.map(id=>{const g=s.gifts.find(g=>g.id===id);return g?.image?media(g.image):''})} target={s.giftWinner} started={s.started}/><h2>{s.phase==='gift'?'Gati për dhuratën!':clock-s.started>=SPIN_MS?won?.title||'Dhurata fituese':'Duke rrotulluar...'}</h2></section>:wonNow&&won?<section className="focus prize-reveal panel"><div className="prize-visual">{won.image?<img className="prize-photo" src={media(won.image)} alt={won.title}/>:<GiftIcon/>}</div><div className="prize-details"><div className="eyebrow">URIME FITUESIT</div><strong className="hero-number">#{s.selected}</strong><h2>{won.title}</h2><p>Urime nga Besa Security!</p></div></section>:s.phase==='miss'?<section className="focus panel"><strong className="hero-number">#{s.selected}</strong><h2>Paç fat herën tjetër!</h2><p>Po përgatitemi për shortin e radhës.</p></section>:<section className="focus panel"><GiftIcon/>{s.gifts.length?<><h2>Urime të gjithë fituesve!</h2><p>Të gjitha {s.gifts.length} dhuratat janë shpërndarë.</p></>:<><h2>Nuk ka dhurata të konfiguruara.</h2>{s.admin&&<a className="button secondary" href="?admin=1">Shto dhuratë në Admin</a>}</>}</section>}</div>
{wonNow&&won&&<GiftCelebration key={s.generation+':'+s.selected+':'+s.giftWinner+':'+s.started}/>}
<div className="stage-footer"><span><b>BESA SECURITY</b> · Your safety, our promise.</span><div className="wall-footer-controls">{s.admin&&<><button className="secondary small" disabled={busy} onClick={()=>action('registration',{open:!s.open})}>{s.open?'Mbyll regjistrimet':'Hap regjistrimet'}</button><button className="danger small reset-button" disabled={busy} onClick={openReset}>RESET</button></>}<a href="?admin=1">{s.admin?'Konfigurimi':'Kyçu si administrator'}</a></div></div>{s.admin&&<dialog className="reset-dialog panel" ref={resetDialog} aria-labelledby="reset-title" onCancel={e=>{if(busy)e.preventDefault()}}><div className="reset-dialog-body"><div className="eyebrow">LOJË E RE</div><h2 id="reset-title">RESET</h2><div className="reset-summary"><strong>{s.gifts.length}/{s.gifts.length}</strong><span>Dhuratat do të jenë përsëri të disponueshme.</span></div><p>Rezultatet, fituesit dhe raundi aktual do të fshihen nga loja. Muzika, emrat dhe fotografitë e dhuratave ruhen. Të gjitha këngët rikthehen në short.</p><fieldset><legend>Pjesëmarrësit</legend><label className={keepIds?'reset-option':'reset-option checked'}><input name="reset-mode" type="radio" checked={!keepIds} onChange={()=>setKeepIds(false)} disabled={busy}/><span><strong>Fillo nga zero</strong><small>Regjistrimet e reja fillojnë nga ID 1.</small></span></label><label className={keepIds?'reset-option checked':'reset-option'}><input name="reset-mode" type="radio" checked={keepIds} onChange={()=>setKeepIds(true)} disabled={busy}/><span><strong>Mbaj ID-të ekzistuese</strong><small>Të gjithë pjesëmarrësit aktualë rikthehen në SPIN.</small></span></label></fieldset>{notice&&<p role="status">{notice}</p>}<div className="inline reset-actions"><button className="secondary" disabled={busy} onClick={()=>resetDialog.current?.close()}>Anulo</button><button className="danger" disabled={busy} onClick={()=>action('reset',{confirm:'RESET',keepParticipants:keepIds})}>{busy?'Duke rivendosur...':'Konfirmo RESET'}</button></div></div></dialog>}</main>}
function Player({s,error}:{s:State|null,error:string}){const h=s?.history.find(h=>h.id===s.playerId);const active=s?.playerId&&s.selected===s.playerId&&s.phase!=='draw';return <main className="player"><Logo/><div className="player-card panel"><div className="eyebrow">BESA LUCKY DRAW</div><h1>{s?.playerId?'Numri yt unik':'Regjistrimi në lojë'}</h1>{s?.playerId?<><div className="ticket-number">#{s.playerId}</div><div className={'pill '+(active?'gold':'green')}>{active?'Je përzgjedhur!':h?'Ke përfunduar lojën':'Je në listën e shortit'}</div><p>{active?'Shiko video wall-in dhe ndiq udhëzimet e moderatorit.':h?'Faleminderit që more pjesë!':'Mbaje këtë faqe të hapur dhe prit shortin në ekranin e madh.'}</p></>:<p>{error||'Duke marrë numrin tënd...'}</p>}<div className="player-count"><strong>{s?.total??'—'}</strong> pjesëmarrës të regjistruar</div></div><small>Your safety, our promise.</small></main>}
function GiftEditor({g,action,upload,busy,deleteBlocked}:{g:Gift,action:(p:string,b:any)=>Promise<void>,upload:(f:FormData)=>Promise<void>,busy:boolean,deleteBlocked:boolean}){const [title,setTitle]=useState(g.title);const deleteDialog=useRef<HTMLDialogElement>(null);useEffect(()=>setTitle(g.title),[g.title]);return <div className="gift-edit">{g.image?<img src={media(g.image)} alt={g.title}/>:<div className="gift-placeholder">🎁</div>}<div className="gift-form"><label>Dhurata {g.id}</label><input value={title} onChange={e=>setTitle(e.target.value)} disabled={g.awardedTo!==null}/><div className="inline"><button className="secondary small" disabled={busy||g.awardedTo!==null||title===g.title} onClick={()=>action('gift-title',{id:g.id,title})}>Ruaj</button><label className="button secondary small upload-label">Foto<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||g.awardedTo!==null} onChange={e=>{const f=e.target.files?.[0];if(f){const d=new FormData;d.set('kind','gift');d.set('giftId',String(g.id));d.set('file',f);upload(d)}e.target.value=''}}/></label><button className="danger small" disabled={busy||g.awardedTo!==null||deleteBlocked} onClick={()=>deleteDialog.current?.showModal()}>Fshij</button></div>{g.awardedTo!==null&&<span className="pill green">Fituesi #{g.awardedTo}</span>}</div><dialog className="reset-dialog panel" ref={deleteDialog} aria-labelledby={'delete-gift-title-'+g.id}><div className="reset-dialog-body"><h2 id={'delete-gift-title-'+g.id}>Fshij dhuratën?</h2><p><strong>{g.title}</strong> do të largohet nga loja dhe nga SPIN-i. Ky veprim nuk mund të zhbëhet.</p><div className="inline reset-actions"><button className="secondary" onClick={()=>deleteDialog.current?.close()}>Anulo</button><button className="danger" disabled={busy} onClick={()=>{deleteDialog.current?.close();void action('gift-delete',{id:g.id,confirm:'DELETE'})}}>Konfirmo fshirjen</button></div></div></dialog></div>}
function Admin({s,refresh}:{s:State,refresh:()=>Promise<void>}){const [tab,setTab]=useState('songs');const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');
async function action(p:string,b:any={}){if(busy)return;setBusy(true);setNotice('');try{await api(p,b);await refresh();setNotice(p==='upload'?'Skedari u ngarkua.':'Ndryshimi u ruajt.')}catch(e:any){setNotice(e.message)}finally{setBusy(false)}}
async function songs(files:FileList|null){if(!files?.length||busy)return;setBusy(true);setNotice('');try{for(const f of Array.from(files)){const d=new FormData;d.set('kind','song');d.set('file',f);d.set('title',f.name.replace(/\.mp3$/i,''));await api('upload',d)}await refresh();setNotice('Muzikat u ngarkuan.')}catch(e:any){setNotice(e.message)}finally{setBusy(false)}}
if(!s.admin)return <main className="player"><Logo/><form className="panel login" onSubmit={e=>{e.preventDefault();action('login',{email,password})}}><div className="eyebrow">QASJE E MBROJTUR</div><h1>Administratori</h1><label>Emaili i administratorit</label><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/><label>Fjalëkalimi</label><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/><button disabled={busy}>Kyçu</button>{notice&&<p role="status">{notice}</p>}<a href="./">Kthehu në video wall</a></form></main>;
return <main className="admin"><header className="admin-header"><Logo/><div className="inline"><a className="button secondary" href="./">Hap Video Wall</a><button className="secondary" onClick={()=>action('logout')}>Dil</button></div></header><div className="admin-title"><div><div className="eyebrow">PANELI I ADMINISTRIMIT</div><h1>Konfigurimi i lojës</h1></div></div><nav className="tabs">{[['songs','Muzika MP3'],['gifts',s.gifts.length+' Dhuratat']].map(([id,label])=><button className={tab===id?'active':''} key={id} onClick={()=>setTab(id)}>{label}</button>)}</nav>{notice&&<div className="notice" role="status">{notice}</div>}
{tab==='songs'?<section className="panel"><div className="rowhead"><div><h2>Biblioteka e muzikës</h2><p>Ngarko MP3 deri 20 MB për këngë. Këngë të mbetura: {s.songsRemaining??s.songs.length}/{s.songs.length}.</p></div><label className="button upload-label">Ngarko MP3<input type="file" accept=".mp3,audio/mpeg" multiple disabled={busy} onChange={e=>{songs(e.target.files);e.target.value=''}}/></label></div>{s.songs.length?s.songs.map(m=><div className="music-row" key={m.id}><span className="music-icon">♫</span><b>{m.title}</b><span className={'pill '+(s.history.some(h=>h.correct===true&&h.songKey===m.key)?'green':'gold')}>{s.history.some(h=>h.correct===true&&h.songKey===m.key)?'E qëlluar':'Në short'}</span><button className="secondary small" disabled={busy||s.currentSong===m.key} onClick={()=>action('song-delete',{id:m.id})}>Hiq</button></div>):<div className="empty">♫<p>Asnjë muzikë e ngarkuar.</p></div>}</section> :<section className="panel"><div className="rowhead"><div><h2>Personalizo dhuratat</h2><p>{s.gifts.length} dhurata të konfiguruara. Vendos emrin dhe fotografinë e secilës dhuratë.</p></div><button className="primary" disabled={busy} onClick={()=>action('gift-add',{})}>+ Shto dhuratë</button></div><div className="gift-grid">{s.gifts.map(g=><GiftEditor key={g.id} g={g} action={action} upload={d=>action('upload',d)} busy={busy} deleteBlocked={(s.phase==='won'&&Date.now()-s.started<DUR)||(['song','gift'].includes(s.phase)&&s.gifts.filter(x=>x.awardedTo===null).length<=1)}/>)}</div></section>}</main>}
export default function Home(){const [mode,setMode]=useState('stage');const [s,setS]=useState<State|null>(null);const [clock,setClock]=useState(Date.now());const [error,setError]=useState('');const joining=useRef(false);const requestId=useRef(0);
async function refresh(){const id=++requestId.current;try{const data=await api('state');if(id===requestId.current){setS(data);setError('')}return data}catch(e:any){if(id===requestId.current)setError(e.message);return null}}
useEffect(()=>{const q=new URLSearchParams(window.location.search);const m=q.has('admin')?'admin':q.has('join')?'join':'stage';setMode(m);let live=true;let updating=false;async function update(){if(updating||!live)return;updating=true;try{const d=await refresh();if(live&&m==='join'&&d&&!d.playerId&&!joining.current&&d.open){joining.current=true;try{await api('join',{});await refresh()}catch(e:any){setError(e.message)}finally{joining.current=false}}}finally{updating=false}}update();const timer=setInterval(update,m==='join'?6000:1100);window.addEventListener('focus',update);const ticker=setInterval(()=>setClock(Date.now()),160);return ()=>{live=false;clearInterval(timer);clearInterval(ticker);window.removeEventListener('focus',update)}},[]);
if(mode==='join')return <Player s={s} error={error||(!s?.open&&s?'Regjistrimet janë mbyllur.':'')}/>;if(!s)return <main className="player"><Logo/><div className="panel"> {error||'Duke përgatitur lojën...'}</div></main>;return mode==='admin'?<Admin s={s} refresh={async()=>{await refresh()}}/>:<><header className="public-header"><Logo/><span className="live-status"><i/> {s.open?'Regjistrimet e hapura':'Regjistrimet e mbyllura'}</span></header><Stage s={s} clock={clock} refresh={refresh}/></>}
