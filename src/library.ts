export type LibrarySource = {baseUrl:string; folder:string};
export const DEFAULT_FOLDER='Pimsleur Japanese 1-5';
export function normalizeSource(baseUrl:string,folder=DEFAULT_FOLDER):LibrarySource {
  let url:URL;
  try {url=new URL(baseUrl.trim());}catch {throw new Error('Enter a complete URL, such as http://localhost:3024/');}
  if(!['http:','https:'].includes(url.protocol))throw new Error('Use an http:// or https:// address.');
  if(url.username||url.password||url.search||url.hash)throw new Error('Use a plain base URL without a password, query string, or fragment.');
  const cleanFolder=folder.trim().replace(/^\/+|\/+$/g,'');
  if(cleanFolder.split('/').some(part=>part==='.'||part==='..')||cleanFolder.includes('\\'))throw new Error('Use a folder name or relative folder path.');
  url.pathname=url.pathname.replace(/\/+$/,'')+'/';
  return {baseUrl:url.href,folder:cleanFolder};
}
export function mediaUrl(source:LibrarySource,track:{relativePath:string}):string {
  const path=[source.folder,track.relativePath].filter(Boolean).join('/');
  return new URL(path.split('/').map(encodeURIComponent).join('/'),source.baseUrl).href;
}
export function isLoopback(source:LibrarySource):boolean {
  return ['localhost','127.0.0.1','[::1]'].includes(new URL(source.baseUrl).hostname);
}
/** Probe the actual browser audio path; no directory scraping or backend proxy. */
export function probeAudio(url:string,signal:AbortSignal):Promise<void>{
  return new Promise((resolve,reject)=>{
    const audio=new Audio();audio.preload='metadata';
    let finished=false;
    const timer=window.setTimeout(()=>finish(new Error('Connection timed out. Check the server address and allow local-network access if your browser asks.')),30000);
    const cancel=()=>finish(new Error('Connection cancelled.'));
    function finish(error?:Error){
      if(finished)return;finished=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);
      audio.onloadedmetadata=null;audio.onerror=null;audio.removeAttribute('src');audio.load();
      if(error)reject(error);else resolve();
    }
    signal.addEventListener('abort',cancel,{once:true});
    if(signal.aborted){cancel();return;}
    audio.onloadedmetadata=()=>Number.isFinite(audio.duration)&&audio.duration>0?finish():finish(new Error('The address did not return playable audio.'));
    audio.onerror=()=>finish(new Error('Could not load Lesson 01. Check the folder structure and server, and allow local-network access if prompted. For remote servers, use HTTPS.'));
    audio.src=url;audio.load();
  });
}
