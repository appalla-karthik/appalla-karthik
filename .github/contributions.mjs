import {readFile, writeFile} from 'node:fs/promises';

const year = new Date().getUTCFullYear();
const url = 'https://github.com/users/appalla-karthik/contributions?from='+year+'-01-01&to='+year+'-12-31';
const response = await fetch(url, {headers: {'User-Agent': 'appalla-karthik-profile'}, signal: AbortSignal.timeout(25000)});
if (!response.ok) throw new Error('Could not read public contributions, HTTP '+response.status);
const html = await response.text();
const headline = html.match(/<h2[^>]*id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\s+in\s+(\d{4})/i);
if(!headline || Number(headline[2])!==year) throw new Error('Unexpected calendar year or format');
const total = Number(headline[1].replaceAll(',',''));
const tips = new Map([...html.matchAll(/<tool-tip[^>]*for="(contribution-day-component-[^"]+)"[^>]*>\s*(No|[\d,]+) contribution/gi)].map(([,id,n])=>[id,n==='No'?0:Number(n.replaceAll(',',''))]));
const start = Date.UTC(year,0,1);
const offset = new Date(start).getUTCDay();
const days = (Date.UTC(year+1,0,1)-start)/86400000;
const values=new Map();
for(const [tag] of html.matchAll(/<td\b[^>]*data-date="[^"]+"[^>]*>/g)){
  const date = tag.match(/data-date="([\d-]+)"/)?.[1];
  const count = tips.get(tag.match(/ id="([^"]+)"/)?.[1]);
  const level = Number(tag.match(/data-level="([0-4])"/)?.[1]);
  const day = (Date.parse(date)-start)/86400000;
  if(day>=0 && day<days && Number.isInteger(day) && Number.isFinite(count) && Number.isFinite(level))
    values.set(day,{count,level});
}
if(values.size!==days || [...values.values()].reduce((sum,v)=>sum+v.count,0)!==total) throw new Error('Incomplete calendar. Keeping previous art.');
const cols=Math.ceil((days+offset)/7);
const ink=['#36383b','#9b4629','#fd6a2f','#ffb45f','#fff5c2'];
function calendar(mobile) {
 const W=1440,H=mobile?428:252;
 const step=mobile?25:18, left=mobile?58:433, top=mobile?212:89;
 const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<title>${total} GitHub contributions in ${year}</title>
<defs><linearGradient id="rail" x2="0" y2="1"><stop stop-color="#434448"/><stop offset="1" stop-color="#232427"/></linearGradient></defs>
<rect x="2" y="2" width="1436" height="${H-4}" rx="19" fill="url(#rail)" stroke="#66676d" stroke-width="3"/>
<rect x="36" y="20" width="1368" height="${H-40}" rx="15" fill="#151518" stroke="#55565b" stroke-width="2"/>
<g font-family="Consolas,monospace" font-weight="700">`];
 for (const x of [19,1421]) for(const y of [24,H-24]) svg.push(`<circle cx="${x}" cy="${y}" r="8" fill="#c1c1be"/><path d="M${x-4} ${y-4}l8 8" stroke="#555" stroke-width="2"/>`);
 const txt=(x,y,label,size,color)=>svg.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${label}</text>`);
 if(mobile){
   txt(62,132,total,118,'#ff763d');txt(440,117,'CONTRIBUTIONS   /   '+year,52,'#fff7e9');
 }else{
   txt(68,65,'GITHUB  /  '+year,26,'#ff8b50');txt(57,161,total,total>9999?88:111,'#fff9e8');txt(69,205,'CONTRIBUTIONS',30,'#fff9e8');
   svg.push('<path d="M392 49v153" stroke="#424246" stroke-width="3"/>')
 }
 const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
 months.forEach((m,i)=>txt(left+Math.floor(((Date.UTC(year,i,1)-start)/86400000+offset)/7)*step,top-19,m,mobile?34:21,'#c1c0bf'));
 for (let j=0;j<cols*7;j++){
   const day=values.get(j-offset);
   if(!day)continue;
   const x=left+Math.floor(j/7)*step,y=top+(j%7)*step;
   svg.push(`<rect x="${x}" y="${y}" rx="3" width="${step-3}" height="${step-3}" fill="${ink[day.level]}"/>`);
 }
 return svg.join('\n')+'\n</g></svg>\n';
}
for(const mobile of [false,true]){
  const content=calendar(mobile);
  const path=new URL('../art/contributions'+(mobile?'mobile':'')+'.svg',import.meta.url);
  const before=await readFile(path,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e; return ''});
  if(before!==content)await writeFile(path,content);
  console.log(year,total,values.size,before===content?'current':'updated');
}
