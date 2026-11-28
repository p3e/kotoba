import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeSource,mediaUrl,isLoopback} from '../src/library.ts';
const catalog=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
test('root URL resolves exact encoded lesson path',()=>{
 const source=normalizeSource('http://localhost:3024');
 assert.equal(mediaUrl(source,catalog.find(t=>t.id==='lesson-1-1')),'http://localhost:3024/Pimsleur%20Japanese%201-5/Pimsleur%20Japanese%201/Pimsleur%20Japanese%201%20-%20Lesson%2001.mp3');
 assert.equal(isLoopback(source),true);
});
test('base path and custom folder remain intact',()=>{
 assert.equal(mediaUrl(normalizeSource('https://example.com/audio','My Japanese'),{relativePath:'Lesson #1 & 2.mp3'}),'https://example.com/audio/My%20Japanese/Lesson%20%231%20%26%202.mp3');
 assert.equal(mediaUrl(normalizeSource('https://example.com/Pimsleur%20Japanese%201-5/',''),{relativePath:"Owner's Manual.pdf"}),"https://example.com/Pimsleur%20Japanese%201-5/Owner's%20Manual.pdf");
});
test('level 5, combined readings, guides, and PDFs use real filenames',()=>{
 const source=normalizeSource('https://example.com');
 for(const [id,ending] of [['lesson-5-1','Pimsleur Japanese 5 - Lesson01.mp3'],['reading-5-1','Pimsleur Japanese 5 - Readings.mp3'],['pdf-0-1',"Owner's Manual.pdf"],['guide-0-2','User Guide 02 - How to Use the Program.mp3']]){
  assert.ok(decodeURI(mediaUrl(source,catalog.find(t=>t.id===id))).endsWith(ending));
 }
 assert.equal(catalog.length,276);
 assert.equal(new Set(catalog.map(t=>mediaUrl(source,t))).size,276);
});
test('rejects unsupported URLs, credentials and folder traversal',()=>{
 for(const url of ['file:///tmp','javascript:alert(1)','https://u:p@example.com/','https://example.com/?key=abc','https://example.com/#hash','example.com'])assert.throws(()=>normalizeSource(url));
 for(const folder of ['../private','Japanese/../secret','a\\b'])assert.throws(()=>normalizeSource('https://example.com',folder));
});
test('public source has no hosted library endpoint or shared progress API',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(app,/\/api\/media|\/api\/progress|chatgpt\.site/);
});
