import {useState,useEffect,useRef,useCallback} from 'react';
import {BookOpen,Bookmark,Play,Pause,SkipBack,SkipForward,RotateCcw,RotateCw,Check,CheckCircle2,Search,SlidersHorizontal,Volume2,X,Trash2,Moon,Repeat,ChevronDown,FolderOpen,Maximize2} from 'lucide-react';
import catalog from './catalog.json';
import LibraryDialog from './LibraryDialog';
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
export default function Home(){
 const [view,setView]=useState('lesson'),[level,setLevel]=useState(1),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const [records,setRecords]=useState<Records>({}),[ready,setReady]=useState(false),[sync,setSync]=useState('saved');
 const [current,setCurrent]=useState<Track>(lessons[0]),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[speed,setSpeed]=useState(1),[volume,setVolume]=useState(1);
 const [settings,setSettings]=useState(false),[focus,setFocus]=useState(false),[autoNext,setAutoNext]=useState(false),[sleep,setSleep]=useState(0),[loop,setLoop]=useState(false);
 const [bookmarkOpen,setBookmarkOpen]=useState(false),[note,setNote]=useState(''),[markTime,setMarkTime]=useState(0),[message,setMessage]=useState('');
 const [source,setSource]=useState<LibrarySource|null>(null),[sourceOpen,setSourceOpen]=useState(false);
 const bookmarkDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(bookmarkOpen)bookmarkDialog.current?.showModal();},[bookmarkOpen]);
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
  const a=audio.current;
  if(a&&a.readyState>0){save(active.current.id,{position:a.currentTime});target.current=a.currentTime;}
  a?.pause();setPlaying(false);sourceRef.current=next;setSource(next);
  try{if(next)localStorage.setItem('kotoba-library',JSON.stringify(next));else localStorage.removeItem('kotoba-library');}catch{toast('Library connected for this session. Browser storage is unavailable.');}
 };
 const trackUrl=(t:Track)=>source?mediaUrl(source,t):undefined;
 const start=(t:Track,at?:number)=>{
  const a=audio.current;if(!a)return;
  if(!sourceRef.current){setFocus(false);setSourceOpen(true);return;}
  const url=mediaUrl(sourceRef.current,t);
  if(a.getAttribute('src')!==url){if(a.readyState>0)save(active.current.id,{position:a.currentTime});target.current=at??(data.current[t.id]?.completed?0:data.current[t.id]?.position||0);a.pause();active.current=t;setCurrent(t);a.src=url;a.load();}
  else if(at!==undefined){a.currentTime=at;}else if(a.ended){a.currentTime=0;}
  a.playbackRate=speed;a.play().catch(()=>toast('Could not play this track. Check your library server and the exact filename.'));
 };
 const toggle=()=>{const a=audio.current;if(!a)return;if(a.paused)start(active.current);else a.pause();};
 const seek=(n:number)=>{const a=audio.current;if(!a||!sourceRef.current||a.readyState===0)return;a.currentTime=Math.max(0,Math.min(n,active.current.duration));setPosition(a.currentTime);save(active.current.id,{position:a.currentTime});};
 const next=(direction:number)=>{const group=catalog.filter(t=>t.kind===current.kind);const index=group.findIndex(t=>t.id===current.id);if(group[index+direction])start(group[index+direction]);};
 useEffect(()=>{if(!sleep)return;const timer=setTimeout(()=>{audio.current?.pause();setSleep(0);toast('Sleep timer finished. Your place is saved.');},Math.max(0,sleep-Date.now()));return()=>clearTimeout(timer)},[sleep]);
 useEffect(()=>{if(!('mediaSession'in navigator))return;navigator.mediaSession.metadata=new MediaMetadata({title:current.title,artist:current.level?`Japanese · Level ${current.level}`:'User guide',album:'Kotoba'});navigator.mediaSession.setActionHandler('play',()=>{if(sourceRef.current)audio.current?.play().catch(()=>{});});navigator.mediaSession.setActionHandler('pause',()=>audio.current?.pause());navigator.mediaSession.setActionHandler('seekbackward',()=>seek((audio.current?.currentTime||0)-15));navigator.mediaSession.setActionHandler('seekforward',()=>seek((audio.current?.currentTime||0)+15));},[current]);
 useEffect(()=>{const keyboard=(e:KeyboardEvent)=>{if(sourceOpen||bookmarkOpen)return;if(e.key==='Escape'){setSettings(false);setFocus(false);return;}if(['INPUT','TEXTAREA','SELECT','BUTTON'].includes((e.target as HTMLElement).tagName)||e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==='Space'){e.preventDefault();toggle();}if(e.code==='ArrowLeft'){e.preventDefault();seek((audio.current?.currentTime||0)-15)}if(e.code==='ArrowRight'){e.preventDefault();seek((audio.current?.currentTime||0)+15)}};window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard)});
 const completed=lessons.filter(t=>records[t.id]?.completed).length;
 const listened=catalog.reduce((sum,t)=>sum+(records[t.id]?.completed?t.duration:records[t.id]?.position||0),0);
 const resume=(records[current.id]?.completed?lessons.find(t=>!records[t.id]?.completed):current)||current;
 const visible=catalog.filter(t=>t.kind===view&&(view==='guide'||t.level===level)).filter(t=>(label(t).toLowerCase().includes(query.toLowerCase()))&&(filter==='all'||filter==='done'&&records[t.id]?.completed||filter==='new'&&!records[t.id]?.completed));
 const marks=catalog.flatMap(t=>(records[t.id]?.bookmarks||[]).map(b=>({track:t,...b})));
 const changeView=(v:string)=>{setView(v);setQuery('');setFilter('all')};
 const openMark=()=>{setMarkTime(audio.current?.currentTime||0);setNote('');setBookmarkOpen(true)};
 const setDone=(t:Track)=>{const done=!data.current[t.id]?.completed;save(t.id,{completed:done});toast(done?'Marked complete.':'Marked unfinished.')};
 return <div className="app-shell">
  <header className="app-header">
   <a className="brand" href="./" aria-label="Kotoba home">kotoba<span>.</span></a>
   <span className="course-name">Japanese</span>
   <button className="library-button" onClick={()=>setSourceOpen(!sourceOpen)} aria-expanded={sourceOpen}><FolderOpen size={18}/><span>{source?'Audio source':'Connect library'}</span></button>
  </header>
  <nav className="main-nav" aria-label="Main navigation">
   {[
    {id:'lesson',name:'Lessons'}, {id:'reading',name:'Reading'}, {id:'bookmarks',name:'Bookmarks'},
    {id:'progress',name:'Progress'}, {id:'guide',name:'Guide'}
   ].map(({id,name})=><button key={id} aria-current={view===id&&!sourceOpen?'page':undefined} onClick={()=>{changeView(id);setSourceOpen(false)}}>{name}{id==='bookmarks'&&marks.length>0&&<span className="nav-count">{marks.length}</span>}</button>)}
  </nav>
  <main id="main-content">
   {sourceOpen?<LibraryDialog source={source} onSave={applySource} onClose={()=>setSourceOpen(false)}/>:<>
    <div className="page-heading">
     <h1>{({lesson:'Audio lessons',reading:'Reading practice',bookmarks:'Bookmarks',progress:'Listening progress',guide:'Course guide'} as Record<string,string>)[view]}</h1>
     <span className="page-meta">{({lesson:'150 lessons · 5 levels',reading:'111 tracks',bookmarks:`${marks.length} saved`,progress:`${completed} of 150 lessons complete`,guide:'10 audio tracks and a manual'} as Record<string,string>)[view]}</span>
    </div>
    {!source&&ready&&<section className="connect-banner">
     <div><h2>Connect your audio library</h2><p>Enter the URL of the server that holds your course files.</p></div>
     <button className="primary-button" onClick={()=>setSourceOpen(true)}>Connect library</button>
    </section>}
    {view==='lesson'&&source&&<section className="resume-row" aria-label="Continue listening">
     <div><h2>{resume.title} <span>· Level {resume.level}</span></h2><p>{records[resume.id]?.position?`${fmt(records[resume.id].position)} of ${fmt(resume.duration)}`:`${minutes(resume)} · Not started`}</p></div>
     <button className="primary-button" disabled={!ready} onClick={()=>current.id===resume.id&&playing?toggle():start(resume)}>{current.id===resume.id&&playing?<Pause size={18}/>:<Play size={18}/>} {current.id===resume.id&&playing?'Pause':records[resume.id]?.position?'Resume':'Play lesson'}</button>
    </section>}
    {(view==='lesson'||view==='reading')&&<>
     <div className="levels" aria-label="Course level">{[1,2,3,4,5].map(l=><button key={l} aria-pressed={level===l} onClick={()=>setLevel(l)}>Level {l}</button>)}</div>
     <div className="list-heading"><h2>Level {level}<span>{catalog.filter(t=>t.kind===view&&t.level===level&&records[t.id]?.completed).length} of {catalog.filter(t=>t.kind===view&&t.level===level).length} complete</span></h2>
      {view==='reading'&&catalog.find(t=>t.kind==='pdf'&&t.level===level)&&<button className="text-button" onClick={()=>{const t=catalog.find(t=>t.kind==='pdf'&&t.level===level)!;if(source)window.open(trackUrl(t),'_blank','noopener,noreferrer');else setSourceOpen(true)}}><BookOpen size={17}/>Reading booklet</button>}
     </div>
    </>}
    {(view==='lesson'||view==='reading'||view==='guide')&&<>
     <div className="list-toolbar">
      <label className="search"><Search size={18}/><input aria-label="Search lessons" placeholder={view==='guide'?'Search guide':'Search lessons'} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="select-wrap"><select aria-label="Filter lessons" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All tracks</option><option value="new">Unfinished</option><option value="done">Completed</option></select><ChevronDown size={16}/></div>
     </div>
     {view==='guide'&&<button className="booklet-link" onClick={()=>{const t=catalog.find(t=>t.id==='pdf-0-1')!;if(source)window.open(trackUrl(t),'_blank','noopener,noreferrer');else setSourceOpen(true)}}><BookOpen size={19}/><span>Owner’s manual</span><small>Open PDF</small></button>}
     <div className="lesson-list" aria-label={view==='reading'?'Reading tracks':'Audio tracks'}>
      {visible.map(t=>{const p=records[t.id]||empty();const selected=current.id===t.id;return <article className={`lesson-row ${selected?'current':''}`} key={t.id}>
       <button className="lesson-main" onClick={()=>selected&&playing?toggle():start(t)} aria-label={`${selected&&playing?'Pause':'Play'} ${label(t)}`}>
        <span className="row-play">{selected&&playing?<Pause size={18}/>:<Play size={18}/>}</span>
        <span className="lesson-title">{t.title}</span>
        <time>{fmt(t.duration)}</time>
        <span className={`lesson-status ${p.completed?'done':''}`}>{selected&&playing?'Playing':p.completed?'Complete':p.position>0?`${fmt(p.position)} played`:'Not started'}</span>
       </button>
       <button className="complete-toggle" aria-pressed={p.completed} aria-label={`${p.completed?'Mark unfinished':'Mark complete'}: ${label(t)}`} title={p.completed?'Mark unfinished':'Mark complete'} onClick={()=>setDone(t)}><CheckCircle2 size={20}/></button>
      </article>})}
     </div>
     {!visible.length&&<div className="empty-state"><h2>No matching tracks</h2><p>Try another search or filter.</p><button className="outline-button" onClick={()=>{setFilter('all');setQuery('')}}>Clear filters</button></div>}
    </>}
    {view==='bookmarks'&&<div className="bookmarks-list">
     {marks.length?marks.sort((a,b)=>a.track.level-b.track.level||a.track.number-b.track.number||a.time-b.time).map(b=><article className="bookmark-row" key={b.id}>
      <button className="icon-button" onClick={()=>start(b.track,b.time)} aria-label={`Play ${label(b.track)} at ${fmt(b.time)}`}><Play size={20}/></button>
      <div><h2>{b.note||'Bookmark'}</h2><p>{label(b.track)} · {fmt(b.time)}</p></div>
      <button className="icon-button" aria-label="Delete bookmark" onClick={()=>save(b.track.id,{bookmarks:records[b.track.id].bookmarks.filter(m=>m.id!==b.id)})}><Trash2 size={18}/></button>
     </article>):<div className="empty-state"><h2>No bookmarks yet</h2><p>Use the bookmark button in the player to save a timestamp and note.</p><button className="outline-button" onClick={()=>changeView('lesson')}>Browse lessons</button></div>}
    </div>}
    {view==='progress'&&<>
     <dl className="stats-summary"><div><dt>Completed</dt><dd>{completed}<span> / 150 lessons</span></dd></div><div><dt>Audio covered</dt><dd>{Math.floor(listened/3600)}<span> hr </span>{Math.floor(listened%3600/60)}<span> min</span></dd></div><div><dt>Bookmarks</dt><dd>{marks.length}</dd></div></dl>
     <section className="progress-levels" aria-label="Progress by level">{[1,2,3,4,5].map(l=>{const n=lessons.filter(t=>t.level===l&&records[t.id]?.completed).length;return <div className="progress-level" key={l}>
      <div className="progress-level-heading"><h2>Level {l}</h2><span>{n} of 30 complete</span></div>
      <div className="lesson-dots">{lessons.filter(t=>t.level===l).map(t=><button key={t.id} aria-label={`${label(t)}, ${records[t.id]?.completed?'complete':records[t.id]?.position?'in progress':'not started'}. Play.`} className={records[t.id]?.completed?'done':records[t.id]?.position?'started':''} onClick={()=>start(t)}>{records[t.id]?.completed?<Check size={16}/>:t.number}</button>)}</div>
     </div>})}</section><p className="footnote">Audio covered counts your saved position in each track, excluding replays.</p>
    </>}
   </>}
   <footer className="page-footer"><span className={sync==='unsaved'?'save-error':''} role="status">{sync==='unsaved'?'Could not save progress. Check your browser storage settings.':'Progress is saved in this browser.'}</span><a href="https://github.com/p3e/kotoba" target="_blank" rel="noreferrer">GitHub</a></footer>
  </main>
  <section className={`player ${focus?'focus-player':''}`} aria-label="Audio player">
   {focus&&<button className="close-focus icon-button" onClick={()=>setFocus(false)} aria-label="Close focus mode"><X/></button>}
   <div className="player-track">
    <button className="focus-button icon-button" onClick={()=>setFocus(!focus)} aria-label={focus?'Close focus mode':'Open focus mode'}><Maximize2 size={20}/></button>
    <div><strong>{current.title}</strong><small>{current.level?`Level ${current.level}`:'Course guide'} · {current.kind==='reading'?'Reading':'Audio'}</small></div>
    <button className="icon-button bookmark-action" onClick={openMark} aria-label="Bookmark this moment"><Bookmark size={20}/></button>
   </div>
   <div className="player-center">
    <div className="transport">
     <button className="track-skip" aria-label="Previous track" onClick={()=>next(-1)}><SkipBack size={18}/></button>
     <button aria-label="Back 15 seconds" className="skip" onClick={()=>seek(position-15)}><RotateCcw size={22}/><span>15</span></button>
     <button className="play-button" aria-label={playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause size={22} fill="currentColor"/>:<Play size={22} fill="currentColor"/>}</button>
     <button aria-label="Forward 15 seconds" className="skip" onClick={()=>seek(position+15)}><RotateCw size={22}/><span>15</span></button>
     <button className="track-skip" aria-label="Next track" onClick={()=>next(1)}><SkipForward size={18}/></button>
    </div>
    <div className="seek-row"><time>{fmt(position)}</time><input aria-label="Playback position" type="range" min="0" max={current.duration} step="1" value={Math.min(position,current.duration)} style={{'--fill':`${position/current.duration*100}%`} as React.CSSProperties} onChange={e=>seek(Number(e.target.value))}/><time>{fmt(current.duration)}</time></div>
   </div>
   <div className="player-actions">
    <button className="speed-button" onClick={()=>setSettings(!settings)} aria-label="Playback speed and settings">{speed}×</button>
    <button className="icon-button repeat-button" aria-label="Repeat track" aria-pressed={loop} onClick={()=>setLoop(!loop)}><Repeat size={19}/></button>
    <button className="icon-button" aria-label="Playback settings" aria-expanded={settings} onClick={()=>setSettings(!settings)}><SlidersHorizontal size={20}/></button>
   </div>
  </section>
  {settings&&<section className="settings-panel" aria-label="Playback settings">
   <div className="panel-title"><h2>Playback settings</h2><button className="icon-button" onClick={()=>setSettings(false)} aria-label="Close settings"><X size={20}/></button></div>
   <fieldset className="speed-options"><legend>Speed</legend>{[.75,1,1.25,1.5].map(s=><button key={s} aria-pressed={speed===s} onClick={()=>{setSpeed(s);if(audio.current)audio.current.playbackRate=s}}>{s}×</button>)}</fieldset>
   <label className="settings-row"><span><Moon size={17}/>Sleep timer</span><select aria-label="Sleep timer" value={sleep?-1:0} onChange={e=>setSleep(Number(e.target.value)?Date.now()+Number(e.target.value)*60000:0)}><option value="0">Off</option>{sleep>0&&<option value="-1" disabled>{Math.max(1,Math.ceil((sleep-Date.now())/60000))} min left</option>}{[15,30,60].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
   <label className="settings-row"><span>Play next track</span><input type="checkbox" checked={autoNext} onChange={e=>setAutoNext(e.target.checked)}/></label>
   <label className="settings-row"><span>Repeat track</span><input type="checkbox" checked={loop} onChange={e=>setLoop(e.target.checked)}/></label>
   <label className="settings-row"><span><Volume2 size={18}/>Volume</span><input aria-label="Volume" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>{setVolume(Number(e.target.value));if(audio.current)audio.current.volume=Number(e.target.value)}}/></label>
   <p>Space: play/pause. Arrow keys: skip 15 seconds.</p>
  </section>}
  {bookmarkOpen&&<dialog ref={bookmarkDialog} className="bookmark-modal" aria-labelledby="bookmark-title" onCancel={()=>setBookmarkOpen(false)} onClick={e=>{if(e.target===bookmarkDialog.current)setBookmarkOpen(false)}}>
   <form onSubmit={e=>{e.preventDefault();save(current.id,{bookmarks:[...(records[current.id]?.bookmarks||[]),{id:crypto.randomUUID(),time:markTime,note:note.trim()}]});setBookmarkOpen(false);toast('Bookmark saved.')}}>
    <div className="panel-title"><h2 id="bookmark-title">Save bookmark</h2><button type="button" className="icon-button" aria-label="Close bookmark" onClick={()=>setBookmarkOpen(false)}><X/></button></div>
    <p>{label(current)} · <strong>{fmt(markTime)}</strong></p>
    <label htmlFor="bookmark-note">Note <span>(optional)</span></label><textarea id="bookmark-note" autoFocus maxLength={500} placeholder="What to practice" value={note} onChange={e=>setNote(e.target.value)}/>
    <button className="primary-button" type="submit">Save bookmark</button>
   </form>
  </dialog>}
  {message&&<div role="status" className="toast">{message}</div>}

  <audio ref={audio} preload="metadata" onLoadedMetadata={()=>{const a=audio.current!;const p=target.current??data.current[active.current.id]?.position??0;a.currentTime=Math.min(p,Math.max(0,a.duration-0.1));target.current=null;a.playbackRate=speed;setPosition(a.currentTime)}} onPlay={()=>setPlaying(true)} onPause={()=>{setPlaying(false);if(audio.current&&audio.current.readyState>0&&target.current===null){save(active.current.id,{position:audio.current.currentTime})}}} onError={()=>{if(playing){setPlaying(false);toast('Audio couldn’t load. Check your library URL and keep the server running.')}}} onTimeUpdate={()=>{const a=audio.current!;setPosition(a.currentTime);if(Date.now()-lastSave.current>5000&&!a.paused){save(active.current.id,{position:a.currentTime});lastSave.current=Date.now()}}} onEnded={()=>{save(active.current.id,{completed:true,position:active.current.duration});if(loop)start(active.current,0);else if(autoNext)next(1);else{setPlaying(false);toast('Lesson complete.')}}}/>
 </div>;
}
