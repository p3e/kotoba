'use client';

import {useState,useEffect,useRef,useCallback} from 'react';
import {Headphones,BookOpen,Bookmark,BarChart3,Play,Pause,SkipBack,SkipForward,RotateCcw,RotateCw,Check,CheckCircle2,Search,SlidersHorizontal,Volume2,X,Plus,Trash2,Cloud,CloudOff,Moon,Repeat,ChevronDown,Flame,Library,ArrowUpRight,FolderOpen} from 'lucide-react';
import catalog from './catalog.json';
import LibraryDialog from './LibraryDialog';
import SeekBar from './SeekBar';
import {seekAudio} from './audio-seek';
import {mediaUrl,normalizeSource,type LibrarySource} from './library';

type Track=typeof catalog[number];
type Mark={id:string,time:number,note:string};
type Progress={position:number,completed:boolean,bookmarks:Mark[],updated:number};
type Records=Record<string,Progress>;
const lessons=catalog.filter(t=>t.kind==='lesson');
const empty=():Progress=>({position:0,completed:false,bookmarks:[],updated:0});
const fmt=(n:number)=>`${Math.floor((n||0)/60)}:${String(Math.floor((n||0)%60)).padStart(2,'0')}`;
const label=(t:Track)=>t.level?`Japanese ${t.level} · ${t.title}`:t.title;
const minutes=(t:Track)=>`${Math.round(t.duration/60)} min`;
const levelNames=['First words, new possibilities.','Build on your beginnings.','Find your conversational rhythm.','Make yourself understood.','Keep the conversation going.'];
function Scenery(){return <svg className="scenery" viewBox="0 0 450 300" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#9dcaff"/><stop offset="1" stopColor="#d3e6ff"/></linearGradient><clipPath id="round"><circle cx="245" cy="155" r="132"/></clipPath></defs><g clipPath="url(#round)"><path fill="url(#sky)" d="M0 0h450v300H0z"/><circle fill="#f4b4a4" cx="290" cy="96" r="38"/><path fill="#8aaeda" d="m90 252 146-163 151 163z"/><path fill="#fff" d="m199 130 37-41 42 45-29-8-13 11-13-15z"/><path fill="#6088b7" d="m0 256 114-86 99 51 137-45 100 85v39H0z"/><path fill="#355d92" d="m0 260 113-47 116 55 150-55 71 30v57H0z"/><path fill="#1b416e" d="m0 282 171-33 163 27 116-38v62H0z"/><path stroke="#93c2e6" strokeWidth="2" opacity=".5" d="M178 278h104m-55 9h85"/></g><g fill="#d0e5ff" opacity=".65"><path d="M72 75h45v2H72zm-12 11h37v2H60zm303 101h48v2h-48z"/></g><text x="391" y="89" fill="#d6e7ff" fontSize="16" writingMode="tb">一歩ずつ</text></svg>}
export default function Home(){
 const [view,setView]=useState('lesson'),[level,setLevel]=useState(1),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const [records,setRecords]=useState<Records>({}),[ready,setReady]=useState(false),[sync,setSync]=useState('saved');
 const [current,setCurrent]=useState<Track>(lessons[0]),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[speed,setSpeed]=useState(1),[volume,setVolume]=useState(1);
 const [settings,setSettings]=useState(false),[focus,setFocus]=useState(false),[autoNext,setAutoNext]=useState(false),[sleep,setSleep]=useState(0),[loop,setLoop]=useState(false);
 const [bookmarkOpen,setBookmarkOpen]=useState(false),[note,setNote]=useState(''),[markTime,setMarkTime]=useState(0),[message,setMessage]=useState('');
 const [source,setSource]=useState<LibrarySource|null>(null),[sourceOpen,setSourceOpen]=useState(false);
 const sourceRef=useRef<LibrarySource|null>(null);
 const audio=useRef<HTMLAudioElement>(null),data=useRef<Records>({}),active=useRef<Track>(lessons[0]),target=useRef<number|null>(null),lastSave=useRef(0);
 const toast=(text:string)=>{setMessage(text);setTimeout(()=>setMessage(''),4500)};
 const save=useCallback((id:string,patch:Partial<Progress>)=>{
  const p={...(data.current[id]||empty()),...patch,updated:Math.max(Date.now(),(data.current[id]?.updated||0)+1)};
  data.current={...data.current,[id]:p};setRecords(data.current);
  try{localStorage.setItem('kotoba-local-progress',JSON.stringify(data.current));setSync('saved');}catch{setSync('unsaved');}
 },[]);
 useEffect(()=>{
  try{
   const stored=JSON.parse(localStorage.getItem('kotoba-library')||'null');
   if(stored){const selected=normalizeSource(stored.baseUrl,stored.folder);sourceRef.current=selected;setSource(selected);}
   const saved=JSON.parse(localStorage.getItem('kotoba-local-progress')||'{}');
   if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
    for(const t of catalog){const p=saved[t.id];if(p&&Number.isFinite(p.position)&&p.position>=0&&typeof p.completed==='boolean'&&Array.isArray(p.bookmarks))data.current[t.id]=p;}
   }
   setRecords({...data.current});
  }catch{setSync('unsaved');}
  const latest=lessons.filter(t=>data.current[t.id]?.updated).sort((a,b)=>data.current[b.id].updated-data.current[a.id].updated)[0];
  if(latest){const chosen=data.current[latest.id].completed?(lessons.find(t=>!data.current[t.id]?.completed)||latest):latest;active.current=chosen;setCurrent(chosen);setLevel(chosen.level);target.current=data.current[chosen.id]?.position||0;}
  setReady(true);
 },[]);
 useEffect(()=>{
  const persist=()=>{if(audio.current&&audio.current.readyState>0&&target.current===null)save(active.current.id,{position:audio.current.currentTime});};
  document.addEventListener('visibilitychange',persist);window.addEventListener('pagehide',persist);
  return()=>{document.removeEventListener('visibilitychange',persist);window.removeEventListener('pagehide',persist)};
 },[save]);
 useEffect(()=>{
  if(!ready||!audio.current)return;
  if(source)audio.current.src=mediaUrl(source,active.current);
  else {audio.current.removeAttribute('src');audio.current.load();}
 },[ready,source]);
 const applySource=(next:LibrarySource|null)=>{
  pendingSeek.current?.abort();pendingSeek.current=null;
  const a=audio.current;
  if(a&&a.readyState>0){save(active.current.id,{position:a.currentTime});target.current=a.currentTime;}
  a?.pause();setPlaying(false);sourceRef.current=next;setSource(next);
  try{if(next)localStorage.setItem('kotoba-library',JSON.stringify(next));else localStorage.removeItem('kotoba-library');}catch{toast('Library connected for this session. Browser storage is unavailable.');}
 };
 const trackUrl=(t:Track)=>source?mediaUrl(source,t):undefined;
 const openDocument=(e:React.MouseEvent)=>{if(!source){e.preventDefault();setSourceOpen(true)}};
 const start=(t:Track,at?:number)=>{
  pendingSeek.current?.abort();pendingSeek.current=null;
  const a=audio.current;if(!a)return;
  if(!sourceRef.current){setSourceOpen(true);return;}
  const url=mediaUrl(sourceRef.current,t);
  if(a.getAttribute('src')!==url){if(a.readyState>0)save(active.current.id,{position:a.currentTime});target.current=at??(data.current[t.id]?.completed?0:data.current[t.id]?.position||0);a.pause();active.current=t;setCurrent(t);a.src=url;a.load();}
  else if(at!==undefined){a.currentTime=at;}else if(a.ended){a.currentTime=0;}
  a.playbackRate=speed;a.play().catch(()=>toast('Could not play this track. Check your library server and the exact filename.'));
 };
 const toggle=()=>{const a=audio.current;if(!a)return;if(a.paused)start(active.current);else a.pause();};
 const pendingSeek=useRef<AbortController|null>(null),seekResume=useRef(false);
 useEffect(()=>()=>pendingSeek.current?.abort(),[]);
 const seek=async(n:number,signal?:AbortSignal)=>{
  const a=audio.current;if(!a||!sourceRef.current||a.readyState===0)return false;
  const resume=pendingSeek.current?seekResume.current:!a.paused,track=active.current.id;
  seekResume.current=resume;
  pendingSeek.current?.abort();
  const operation=new AbortController();pendingSeek.current=operation;
  const cancel=()=>operation.abort();signal?.addEventListener('abort',cancel,{once:true});
  if(signal?.aborted)operation.abort();
  const destination=Math.max(0,Math.min(n,Number.isFinite(a.duration)?a.duration:active.current.duration));
  a.pause();setPosition(destination);
  try{
   await seekAudio(a,destination,operation.signal);
   if(operation.signal.aborted||active.current.id!==track)return false;
   save(track,{position:a.currentTime});
   if(resume)await a.play();
   return true;
  }catch(error){
   if(!operation.signal.aborted&&!(error instanceof Error&&error.name==='AbortError'))toast(error instanceof Error?error.message:'Could not seek this audio.');
   return false;
  }finally{
   signal?.removeEventListener('abort',cancel);
   if(pendingSeek.current===operation)pendingSeek.current=null;
  }
 };
 const next=(direction:number)=>{const group=catalog.filter(t=>t.kind===current.kind);const index=group.findIndex(t=>t.id===current.id);if(group[index+direction])start(group[index+direction]);};
 useEffect(()=>{if(!sleep)return;const timer=setTimeout(()=>{audio.current?.pause();setSleep(0);toast('Sleep timer finished. Your place is saved.');},Math.max(0,sleep-Date.now()));return()=>clearTimeout(timer)},[sleep]);
 useEffect(()=>{if(!('mediaSession'in navigator))return;navigator.mediaSession.metadata=new MediaMetadata({title:current.title,artist:current.level?`Japanese · Level ${current.level}`:'User guide',album:'Kotoba'});navigator.mediaSession.setActionHandler('play',()=>{if(sourceRef.current)audio.current?.play().catch(()=>{});});navigator.mediaSession.setActionHandler('pause',()=>audio.current?.pause());navigator.mediaSession.setActionHandler('seekbackward',()=>seek((audio.current?.currentTime||0)-15));navigator.mediaSession.setActionHandler('seekforward',()=>seek((audio.current?.currentTime||0)+15));},[current]);
 useEffect(()=>{const keyboard=(e:KeyboardEvent)=>{if(['INPUT','TEXTAREA','SELECT','BUTTON'].includes((e.target as HTMLElement).tagName)||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='Space'){e.preventDefault();toggle();}if(e.code==='ArrowLeft'){e.preventDefault();seek((audio.current?.currentTime||0)-15)}if(e.code==='ArrowRight'){e.preventDefault();seek((audio.current?.currentTime||0)+15)}};window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard)});
 const completed=lessons.filter(t=>records[t.id]?.completed).length;
 const levelComplete=lessons.filter(t=>t.level===level&&records[t.id]?.completed).length;
 const listened=catalog.reduce((sum,t)=>sum+(records[t.id]?.completed?t.duration:records[t.id]?.position||0),0);
 const resume=(records[current.id]?.completed?lessons.find(t=>!records[t.id]?.completed):current)||current;
 const visible=catalog.filter(t=>t.kind===view&&(view==='guide'||t.level===level)).filter(t=>(label(t).toLowerCase().includes(query.toLowerCase()))&&(filter==='all'||filter==='done'&&records[t.id]?.completed||filter==='new'&&!records[t.id]?.completed));
 const marks=catalog.flatMap(t=>(records[t.id]?.bookmarks||[]).map(b=>({track:t,...b})));
 const changeView=(v:string)=>{setView(v);setQuery('');setFilter('all')};
 const openMark=()=>{setMarkTime(audio.current?.currentTime||0);setNote('');setBookmarkOpen(true)};
 const setDone=(t:Track)=>{const done=!data.current[t.id]?.completed;save(t.id,{completed:done});toast(done?'Lesson marked complete. Nice work.':'Lesson marked as unfinished.')};
 return <div className="app-shell">
  <aside className="sidebar"><a className="brand" href="./" aria-label="Kotoba home"><span className="brand-icon">こ</span><span>kotoba<span className="brand-dot">.</span></span></a><p className="eyebrow sidebar-label">YOUR LEARNING SPACE</p><nav aria-label="Main navigation">{[{id:'lesson',name:'Audio lessons',icon:Headphones},{id:'reading',name:'Reading practice',icon:BookOpen},{id:'bookmarks',name:'Saved moments',icon:Bookmark},{id:'progress',name:'Your progress',icon:BarChart3}].map(({id,name,icon:Icon})=><button key={id} className={`nav-item ${view===id?'active':''}`} onClick={()=>changeView(id)}><Icon size={20}/><span>{name}</span>{id==='bookmarks'&&marks.length>0&&<b>{marks.length}</b>}</button>)}</nav><div className="sidebar-bottom"><div className="daily-note"><span className="mini-sun">日</span><strong>A little, every day.</strong><p>One lesson. Your voice.<br/>A new way to connect.</p></div><button className={`nav-item ${view==='guide'?'active':''}`} onClick={()=>changeView('guide')}><Library size={20}/>Learning guide</button><div className="personal"><span>J</span><div><strong>My Japanese journey</strong><small>Personal audio library</small></div></div></div></aside>
  <div className="workspace"><header className="topbar"><div className="course"><span className="japan-flag"/><span>Japanese</span><span className="pill">LEVELS 1–5</span></div><div className="topbar-tools"><span className="sync-status">{sync==='unsaved'?<CloudOff size={17}/>:<Check size={17}/>}<span>{sync==='unsaved'?'Progress not saved':'Saved on this device'}</span></span><button className="library-button" onClick={()=>setSourceOpen(true)} title={source?.baseUrl||'Connect your own audio server'}><FolderOpen size={18}/>{source?'Library':'Connect library'}</button></div></header>
  <main>{!source&&ready&&<section className="connect-banner"><FolderOpen size={24}/><div><strong>Bring your own audio library</strong><p>Connect a URL to start listening. Your files stay on your server.</p></div><button className="primary-button" onClick={()=>setSourceOpen(true)}>Connect library</button></section>}<div className="page-heading"><div><p className="eyebrow">{view==='lesson'?'LISTEN. SPEAK. REPEAT.':'YOUR JAPANESE JOURNEY'}</p><h1>{({lesson:'Make room for Japanese.',reading:'A new way to read.',bookmarks:'Worth another listen.',progress:'Every lesson adds up.',guide:'Start on the right note.'} as Record<string,string>)[view]}</h1><p>{({lesson:'Your next conversation starts with a little practice.',reading:'Follow along with your reading audio and booklets.',bookmarks:'Return to the phrases and moments you want to practice.',progress:'A clear view of how far you’ve come.',guide:'Get to know the method, and make it your own.'} as Record<string,string>)[view]}</p></div><span className="heading-kanji" aria-hidden="true">{view==='reading'?'読む':'ことば'}</span></div>
  {view==='lesson'&&<><section className="hero-row"><div className="continue-card"><div className="hero-content"><span className="hero-label"><span/> {records[resume.id]?.position?'PICK UP WHERE YOU LEFT OFF':'YOUR DAILY PRACTICE'}</span><h2>Japanese {resume.level}<br/><span>{resume.title}</span></h2><p>{records[resume.id]?.position?`${fmt(records[resume.id].position)} listened · ${minutes(resume)} lesson`:'Find a quiet moment. Let’s begin.'}</p><button className="white-button" disabled={!ready} onClick={()=>start(resume)}><Play size={17} fill="currentColor"/>{records[resume.id]?.position?'Continue lesson':'Start listening'}</button></div><Scenery/><span className="art-caption">ONE STEP AT A TIME</span></div><div className="journey-card"><div className="journey-top"><span className="soft-icon"><BarChart3 size={20}/></span><span>THE BIG PICTURE</span></div><div className="progress-ring" style={{'--progress':`${completed/150*360}deg`} as React.CSSProperties}><div><strong>{completed}<span>/150</span></strong><small>lessons complete</small></div></div><div className="journey-footer"><span>{Math.round(listened/60)} min practiced</span><button onClick={()=>changeView('progress')} aria-label="View your progress"><ArrowUpRight size={20}/></button></div></div></section></>}
  {(view==='lesson'||view==='reading')&&<><section className="library-heading"><div><h2>{view==='lesson'?'Your lesson library':'Reading library'}</h2><p>{view==='lesson'?'Five levels. A world of conversation.':'Listen, follow along, and say it aloud.'}</p></div><span className="subtle-count">{view==='lesson'?'150 audio lessons':'111 reading tracks'}</span></section><div className="levels" role="tablist" aria-label="Course level">{[1,2,3,4,5].map(l=><button key={l} role="tab" aria-selected={level===l} onClick={()=>setLevel(l)} className={level===l?'selected':''}><span>Level {l}</span><small>{lessons.filter(t=>t.level===l&&records[t.id]?.completed).length}/30 complete</small></button>)}</div><div className="list-heading"><div><h3>Japanese {level}</h3><span>{levelNames[level-1]}</span></div>{view==='reading'&&catalog.find(t=>t.kind==='pdf'&&t.level===level)&&<a className="outline-button" target="_blank" rel="noreferrer" href={trackUrl(catalog.find(t=>t.kind==='pdf'&&t.level===level)!)} onClick={openDocument}><BookOpen size={16}/>Open booklet</a>}</div></>}
  {(view==='lesson'||view==='reading'||view==='guide')&&<><div className="list-toolbar"><label className="search"><Search size={18}/><input aria-label="Search lessons" placeholder={view==='guide'?'Search the guide…':'Search lessons…'} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="select-wrap"><select aria-label="Filter lessons" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All lessons</option><option value="new">Not completed</option><option value="done">Completed</option></select><ChevronDown size={15}/></div></div>{view==='guide'&&<a className="booklet-banner" href={trackUrl(catalog.find(t=>t.id==='pdf-0-1')!)} onClick={openDocument} target="_blank" rel="noreferrer"><BookOpen/><div><strong>Owner’s manual</strong><span>Your original PDF guide to the Pimsleur method</span></div><ArrowUpRight/></a>}<div className="lesson-grid">{visible.map(t=>{const p=records[t.id]||empty();const selected=current.id===t.id;return <article className={`lesson-card ${selected?'current':''} ${p.completed?'completed':''}`} key={t.id}><button className="lesson-main" onClick={()=>selected&&playing?toggle():start(t)} aria-label={`${selected&&playing?'Pause':'Play'} ${label(t)}`}><span className={`lesson-number ${p.completed?'done':''}`}>{p.completed?<Check size={20}/>:String(t.number).padStart(2,'0')}</span><span className="lesson-description"><strong>{t.title}</strong><small>{selected&&playing?<span className="playing-label">Now playing</span>:p.completed?'Completed':p.position>0?`${fmt(p.position)} of ${fmt(t.duration)}`:`${minutes(t)} · ${t.kind==='lesson'?'Audio lesson':t.kind==='reading'?'Reading practice':'User guide'}`}</small></span><span className="card-play">{selected&&playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</span></button><button className="complete-toggle" aria-label={`${p.completed?'Mark unfinished':'Mark complete'}: ${label(t)}`} title={p.completed?'Mark unfinished':'Mark complete'} onClick={()=>setDone(t)}><CheckCircle2 size={17}/></button>{p.position>0&&!p.completed&&<span className="card-progress" style={{width:`${Math.min(100,p.position/t.duration*100)}%`}}/>}</article>})}</div>{!visible.length&&<div className="empty-state"><Search/><h3>No lessons found</h3><p>Try another search or filter.</p><button className="outline-button" onClick={()=>{setFilter('all');setQuery('')}}>Clear filters</button></div>}</>}
  {view==='bookmarks'&&<div className="bookmarks-list">{marks.length?marks.sort((a,b)=>a.track.level-b.track.level||a.track.number-b.track.number||a.time-b.time).map(b=><article className="bookmark-card" key={b.id}><button className="bookmark-play" onClick={()=>start(b.track,b.time)} aria-label={`Play bookmark at ${fmt(b.time)}`}><Play size={19} fill="currentColor"/></button><div><small>{label(b.track)} · {fmt(b.time)}</small><h3>{b.note||'Saved moment'}</h3></div><button className="icon-button" aria-label="Delete bookmark" onClick={()=>{save(b.track.id,{bookmarks:records[b.track.id].bookmarks.filter(m=>m.id!==b.id)})}}><Trash2 size={18}/></button></article>):<div className="empty-state"><Bookmark size={36}/><h3>Keep the moments that matter.</h3><p>Tap the bookmark in the player to save a phrase<br/>with a timestamp and a note.</p><button className="primary-button" onClick={()=>changeView('lesson')}>Explore your lessons</button></div>}</div>}
  {view==='progress'&&<><div className="stats-grid"><div><span>Lessons complete</span><strong>{completed}<small> / 150</small></strong></div><div><span>Time practiced</span><strong>{Math.floor(listened/3600)}<small> hr </small>{Math.round(listened%3600/60)}<small> min</small></strong></div><div><span>Saved moments</span><strong>{marks.length}</strong></div></div><section className="progress-levels">{[1,2,3,4,5].map(l=>{const n=lessons.filter(t=>t.level===l&&records[t.id]?.completed).length;return <div className="progress-level" key={l}><div><h3>Japanese {l}</h3><span>{n} of 30 complete</span></div><div className="progress-track"><span style={{width:`${n/30*100}%`}}/></div><div className="lesson-dots">{lessons.filter(t=>t.level===l).map(t=><button key={t.id} aria-label={`Play ${label(t)}`} className={records[t.id]?.completed?'done':records[t.id]?.position?'started':''} onClick={()=>start(t)}>{records[t.id]?.completed?<Check size={13}/>:t.number}</button>)}</div></div>})}</section><p className="footnote">Practice time reflects your saved position in each track. Replays aren’t added twice.</p></>}
  <footer className="page-footer"><span>ことば · words bring us closer</span><button onClick={()=>changeView('guide')}>Your audio collection · Learning guide</button></footer>
  </main></div>
  <section className={`player ${focus?'focus-player':''}`} aria-label="Audio player">{focus&&<button className="close-focus icon-button" onClick={()=>setFocus(false)} aria-label="Close focus mode"><X/></button>}<div className="player-track"><button className="album-art" onClick={()=>setFocus(!focus)} aria-label={focus?'Close focus mode':'Open focus mode'}>言</button><div><strong>{current.title}</strong><small>{current.level?`Japanese ${current.level}`:'Learning guide'}<span> · {current.kind==='reading'?'Reading practice':'Audio lesson'}</span></small></div><button className="icon-button bookmark-action" onClick={openMark} aria-label="Bookmark this moment"><Bookmark size={20}/></button></div><div className="player-center"><div className="transport"><button aria-label="Previous track" onClick={()=>next(-1)}><SkipBack size={18}/></button><button aria-label="Back 15 seconds" className="skip" onClick={()=>seek(position-15)}><RotateCcw size={22}/><span>15</span></button><button className="play-button" aria-label={playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause size={23} fill="currentColor"/>:<Play size={23} fill="currentColor"/>}</button><button aria-label="Forward 15 seconds" className="skip" onClick={()=>seek(position+15)}><RotateCw size={22}/><span>15</span></button><button aria-label="Next track" onClick={()=>next(1)}><SkipForward size={18}/></button></div><SeekBar key={`${current.id}:${source?.baseUrl}:${source?.folder}`} audio={audio} position={position} duration={current.duration} onSeek={seek} onError={()=>toast('Could not resume playback. Press play to try again.')}/></div><div className="player-actions"><button className="speed-button" onClick={()=>setSettings(!settings)} aria-label="Playback speed and settings">{speed}×</button><button className={`icon-button ${loop?'enabled':''}`} aria-label="Repeat track" aria-pressed={loop} onClick={()=>setLoop(!loop)}><Repeat size={19}/></button><button className={`icon-button ${sleep?'enabled':''}`} aria-label="Playback settings" onClick={()=>setSettings(!settings)}><SlidersHorizontal size={20}/></button></div></section>
  {settings&&<div className="settings-panel"><div className="panel-title"><h3>Make it your pace</h3><button className="icon-button" onClick={()=>setSettings(false)} aria-label="Close settings"><X size={18}/></button></div><label>Playback speed<div className="speed-options">{[.75,1,1.25,1.5].map(s=><button key={s} className={speed===s?'selected':''} onClick={()=>{setSpeed(s);if(audio.current)audio.current.playbackRate=s}}>{s}×</button>)}</div></label><label className="settings-row"><span><Moon size={17}/>Sleep timer</span><select aria-label="Sleep timer" value={sleep?-1:0} onChange={e=>setSleep(Number(e.target.value)?Date.now()+Number(e.target.value)*60000:0)}><option value="0">Off</option>{sleep>0&&<option value="-1" disabled>{Math.max(1,Math.ceil((sleep-Date.now())/60000))} min left</option>}{[15,30,60].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label><label className="settings-row"><span>Play next automatically</span><input type="checkbox" checked={autoNext} onChange={e=>setAutoNext(e.target.checked)}/></label><label className="settings-row"><span><Volume2 size={18}/>Volume</span><input aria-label="Volume" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>{setVolume(Number(e.target.value));if(audio.current)audio.current.volume=Number(e.target.value)}}/></label><p>Space to play/pause · ← / → to skip 15s</p></div>}
  {bookmarkOpen&&<div className="modal-overlay" onClick={()=>setBookmarkOpen(false)}><form className="bookmark-modal" role="dialog" aria-modal="true" aria-labelledby="bookmark-title" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();save(current.id,{bookmarks:[...(records[current.id]?.bookmarks||[]),{id:crypto.randomUUID(),time:markTime,note:note.trim()}]});setBookmarkOpen(false);toast('Moment saved. Find it in Saved moments.')}}><div className="panel-title"><h2 id="bookmark-title">Save this moment</h2><button type="button" className="icon-button" aria-label="Close bookmark" onClick={()=>setBookmarkOpen(false)}><X/></button></div><p>{label(current)} · <strong>{fmt(markTime)}</strong></p><label htmlFor="bookmark-note">What would you like to remember?</label><textarea id="bookmark-note" autoFocus maxLength={500} placeholder="A phrase to practice, a pronunciation to revisit…" value={note} onChange={e=>setNote(e.target.value)}/><button className="primary-button" type="submit"><Bookmark size={17}/>Save moment</button></form></div>}
  {sourceOpen&&<LibraryDialog source={source} onSave={applySource} onClose={()=>setSourceOpen(false)}/>}
  {message&&<div role="status" className="toast">{message}</div>}
  <audio ref={audio} preload="auto" onLoadedMetadata={()=>{const a=audio.current!;const p=target.current??data.current[active.current.id]?.position??0;a.currentTime=Math.min(p,Math.max(0,a.duration-0.1));target.current=null;a.playbackRate=speed;setPosition(a.currentTime)}} onPlay={()=>setPlaying(true)} onPause={()=>{setPlaying(false);if(audio.current&&audio.current.readyState>0&&target.current===null){save(active.current.id,{position:audio.current.currentTime})}}} onError={()=>{if(playing){setPlaying(false);toast('Audio couldn’t load. Check your library URL and keep the server running.')}}} onTimeUpdate={()=>{const a=audio.current!;setPosition(a.currentTime);if(Date.now()-lastSave.current>5000&&!a.paused){save(active.current.id,{position:a.currentTime});lastSave.current=Date.now()}}} onEnded={()=>{save(active.current.id,{completed:true,position:active.current.duration});if(loop)start(active.current,0);else if(autoNext)next(1);else{setPlaying(false);toast('Lesson complete. Take that progress with you.')}}}/>
 </div>
}
