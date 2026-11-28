import {useEffect,useRef,useState} from 'react';
import {Link,LoaderCircle,X} from 'lucide-react';
import {DEFAULT_FOLDER,isLoopback,mediaUrl,normalizeSource,probeAudio,type LibrarySource} from './library';
import catalog from './catalog.json';
const first=catalog.find(t=>t.id==='lesson-1-1')!;
export default function LibraryDialog({source,onSave,onClose}:{source:LibrarySource|null;onSave:(value:LibrarySource|null)=>void;onClose:()=>void}){
 const controller=useRef<AbortController|null>(null);
 const [base,setBase]=useState(source?.baseUrl||''),[folder,setFolder]=useState(source?.folder??DEFAULT_FOLDER),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>()=>{controller.current?.abort();},[]);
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
 return <section className="library-settings" aria-labelledby="library-heading"><form onSubmit={connect}>
  <div className="panel-title"><h1 id="library-heading">Audio library</h1><button type="button" className="icon-button" aria-label="Close library settings" onClick={onClose}><X/></button></div>
  <p>Enter the address of your audio server. Kotoba plays the files from that address.</p>
  <label htmlFor="library-url">Library base URL</label><div className="library-input"><Link size={18}/><input id="library-url" type="url" required autoFocus placeholder="http://localhost:3024/" value={base} onChange={e=>{setBase(e.target.value);setError('')}} disabled={busy}/></div>
  <details className="folder-details"><summary>Folder and file layout</summary><label htmlFor="library-folder">Collection folder</label><input id="library-folder" value={folder} onChange={e=>{setFolder(e.target.value);setError('')}} disabled={busy}/><small>Leave this blank if the base URL already opens the collection folder.</small>
  <pre>{`${DEFAULT_FOLDER}/\n  Pimsleur Japanese 1/\n    Pimsleur Japanese 1 - Lesson 01.mp3\n    … Lesson 30.mp3\n    Reading lessons/\n      Pimsleur Japanese 1 - Reading 01.mp3\n      Pimsleur Japanese 1 - Reading.pdf\n  Pimsleur Japanese 2/\n  Pimsleur Japanese 3/\n  Pimsleur Japanese 4/\n  Pimsleur Japanese 5/\n    Pimsleur Japanese 5 - Lesson01.mp3\n    Reading lessons/\n      Pimsleur Japanese 5 - Readings.mp3\n  User Guide/\n  Owner's Manual.pdf`}</pre><p>Filenames must match this collection. Level 5 has no space between “Lesson” and its number. The connection check tests Level 1, Lesson 01.</p></details>
  {preview&&<div className="url-preview"><strong>First lesson URL</strong><code>{preview}</code></div>}
  {loopback&&<p className="connection-note">Localhost connects to this device. Keep the audio server running, and allow your browser’s local-network permission if asked. On a phone, use a reachable address for the computer serving the files.</p>}
  <p className="library-privacy">Kotoba saves this URL and your progress in this browser. Your audio stays on your server.</p>
  {error&&<p className="connection-error" role="alert">{error}</p>}
  <button className="primary-button" type="submit" disabled={busy}>{busy?<LoaderCircle className="spinner" size={18}/>:<Link size={18}/>} {busy?'Checking connection…':'Connect library'}</button>
  {source&&<button type="button" className="disconnect-button" disabled={busy} onClick={()=>{onSave(null);onClose()}}>Disconnect library</button>}
  <a className="server-download" href="./serve-library.py" download>Download the local audio server</a>
 </form></section>;
}
