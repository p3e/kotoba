import {useEffect,useRef,useState} from 'react';
import {FolderOpen,Link,LoaderCircle,X} from 'lucide-react';
import {DEFAULT_FOLDER,isLoopback,mediaUrl,normalizeSource,probeAudio,type LibrarySource} from './library';
import catalog from './catalog.json';
const first=catalog.find(t=>t.id==='lesson-1-1')!;
export default function LibraryDialog({source,onSave,onClose}:{source:LibrarySource|null;onSave:(value:LibrarySource|null)=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),controller=useRef<AbortController|null>(null);
 const [base,setBase]=useState(source?.baseUrl||''),[folder,setFolder]=useState(source?.folder??DEFAULT_FOLDER),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{dialog.current?.showModal();return()=>{controller.current?.abort();};},[]);
 let preview='';let loopback=false;
 try{const s=normalizeSource(base,folder);preview=decodeURI(mediaUrl(s,first));loopback=isLoopback(s);}catch{}
 async function connect(e:React.FormEvent){
  e.preventDefault();setError('');let next:LibrarySource;
  try{next=normalizeSource(base,folder);}catch(e){setError((e as Error).message);return;}
  controller.current=new AbortController();setBusy(true);
  try{await probeAudio(mediaUrl(next,first),controller.current.signal);onSave(next);onClose();}
  catch(e){if(!controller.current.signal.aborted)setError((e as Error).message);}
  finally{setBusy(false);}
 }
 return <dialog ref={dialog} className="library-dialog" onCancel={onClose} onClick={e=>{if(e.target===dialog.current)onClose();}}><form onSubmit={connect}>
  <div className="panel-title"><span className="soft-icon"><FolderOpen size={22}/></span><button type="button" className="icon-button" aria-label="Close library settings" onClick={onClose}><X/></button></div>
  <h2>Your audio. Your library.</h2><p>Connect a server with your Japanese audio collection. Lessons stream directly from your URL.</p>
  <label htmlFor="library-url">Library base URL</label><div className="library-input"><Link size={18}/><input id="library-url" type="url" required autoFocus placeholder="http://localhost:3024/" value={base} onChange={e=>{setBase(e.target.value);setError('')}} disabled={busy}/></div>
  <label htmlFor="library-folder">Collection folder</label><input id="library-folder" value={folder} onChange={e=>{setFolder(e.target.value);setError('')}} disabled={busy}/><small>Leave this blank if the base URL already opens the collection folder.</small>
  <details><summary>Expected folder structure</summary><pre>{`${DEFAULT_FOLDER}/\n  Pimsleur Japanese 1/\n    Pimsleur Japanese 1 - Lesson 01.mp3\n    … Lesson 30.mp3\n    Reading lessons/\n      Pimsleur Japanese 1 - Reading 01.mp3\n      Pimsleur Japanese 1 - Reading.pdf\n  Pimsleur Japanese 2/\n  Pimsleur Japanese 3/\n  Pimsleur Japanese 4/\n  Pimsleur Japanese 5/\n    Pimsleur Japanese 5 - Lesson01.mp3\n    Reading lessons/\n      Pimsleur Japanese 5 - Readings.mp3\n  User Guide/\n  Owner's Manual.pdf`}</pre><p>Filenames must match this collection. Level 5 has no space between “Lesson” and its number. The connection check tests Level 1, Lesson 01.</p></details>
  {preview&&<div className="url-preview"><strong>First lesson URL</strong><code>{preview}</code></div>}
  {loopback&&<p className="connection-note">Localhost connects to this device. Keep the audio server running, and allow your browser’s local-network permission if asked. On a phone, use a reachable address for the computer serving the files.</p>}
  <p className="library-privacy">Your library URL and progress stay in this browser. No audio is uploaded to this app.</p>
  {error&&<p className="connection-error" role="alert">{error}</p>}
  <button className="primary-button" type="submit" disabled={busy}>{busy?<LoaderCircle className="spinner" size={18}/>:<Link size={18}/>} {busy?'Checking first lesson…':'Connect library'}</button>
  {source&&<button type="button" className="disconnect-button" disabled={busy} onClick={()=>{onSave(null);onClose()}}>Disconnect library</button>}
  <a className="server-download" href="./serve-library.py" download>Download the local audio server</a>
 </form></dialog>;
}
