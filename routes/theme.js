const {run,settings}=require('../db');
const {h,form,page,need,log}=require('../lib');
const {save}=require('./media');
const FONTS={system:'system-ui,sans-serif',serif:'Georgia,serif',condensed:'"Barlow Condensed","Arial Narrow",sans-serif',mono:'ui-monospace,monospace'};
const COLORS={accent:'Primary',second:'Secondary',bg:'Background',surface:'Panels',text:'Text'};
const KEYS=[...Object.keys(COLORS),'font','radius','css'];
const PRESETS={dark:{accent:'#ffb02e',second:'#12684a',bg:'#161b24',surface:'#1f2633',text:'#dde3ec'},light:{accent:'#a85d00',second:'#12684a',bg:'#eef1f5',surface:'#ffffff',text:'#17202c'}};
const set=(k,v)=>run('INSERT OR REPLACE INTO settings VALUES(?,?)',k,v);
const history=()=>{try{return JSON.parse(settings().theme_history||'[]')}catch{return[]}};
// Keep the look being replaced, so it can be brought back
const apply=values=>{const now=settings();set('theme_history',JSON.stringify([{at:new Date().toISOString().slice(0,16),v:Object.fromEntries(KEYS.map(k=>[k,now[k]]))},...history()].slice(0,5)));for(const k of KEYS)if(values[k]!==undefined)set(k,values[k]);};
const guard=[need('admin'),need('settings')];
module.exports=app=>{
app.get('/admin/theme',...guard,(req,res)=>{const s=settings();
 page(req,res,'Appearance',`<p><a href="/admin">Back to dashboard</a></p><h1>Appearance</h1><p>Changes preview here as you pick. Members see them after you publish.</p>${form(req,'/admin/theme',`${Object.entries(COLORS).map(([k,l])=>`<p>${l} <input type="color" name="${k}" value="${h(s[k])}" data-var="${k}"></p>`).join('')}<p>Font <select name="font" data-var="font">${Object.entries(FONTS).map(([k,v])=>`<option value="${k}" data-css="${h(v)}"${k===s.font?' selected':''}>${k}</option>`).join('')}</select></p><p>Corner radius <input type="number" name="radius" min="0" max="16" value="${h(s.radius)}" data-var="radius"></p>${req.can('custom_css')?`<textarea name="css" placeholder="Custom CSS" maxlength="10000">${h(s.css)}</textarea>`:''}<button>Publish theme</button> <button name="preset" value="dark">Use dark</button> <button name="preset" value="light">Use light</button>`)}
 <h2>Logo and favicon</h2>${['logo','favicon'].map(k=>`<form method="post" action="/admin/theme/image" enctype="multipart/form-data"><input type="hidden" name="_csrf" value="${req.csrf}">${k} <input type="file" name="image" accept="image/png,image/jpeg,image/webp" required><input type="hidden" name="kind" value="${k}"> <button>Upload</button></form>`).join('')}${form(req,'/admin/theme','<button name="preset" value="noimages">Remove logo and favicon</button>')}
 <h2>Previous themes</h2>${history().map((x,i)=>form(req,'/admin/theme',`${h(x.at)} UTC <button name="restore" value="${i}">Restore</button>`)).join('')||'<p>None yet.</p>'}`);});
app.post('/admin/theme',...guard,(req,res)=>{const b=req.body;let v;
 if(b.preset==='noimages'){set('logo','');set('favicon','');}
 else{if(b.restore!==undefined){v={...history()[Number(b.restore)]?.v};if(!v.bg)return res.sendStatus(404);}
  else if(Object.hasOwn(PRESETS,b.preset))v=PRESETS[b.preset];
  else{v=Object.fromEntries(KEYS.map(k=>[k,b[k]]));
   if(Object.keys(COLORS).some(k=>!/^#[0-9a-f]{6}$/i.test(v[k]))||!Object.hasOwn(FONTS,v.font)||!/^(1[0-6]|\d)$/.test(v.radius))return res.status(400).send('Check the colors, font and radius (0-16).');}
  if(!req.can('custom_css'))delete v.css;else if(v.css!==undefined)v.css=String(v.css).slice(0,10000);
  apply(v);}
 log(req,'changed the theme');res.redirect('/admin/theme');});
app.post('/admin/theme/image',...guard,(req,res)=>{const k=req.body.kind==='favicon'?'favicon':'logo',name=save(req.file);if(!name)return res.status(400).send('Upload a PNG, JPG, GIF or WebP image.');
 set(k,name);log(req,'changed the '+k);res.redirect('/admin/theme');});
};
module.exports.css=(req,res)=>{const s=settings();res.type('css').set('Cache-Control','no-cache').send(`:root{${Object.keys(COLORS).map(k=>`--${k}:${s[k]}`).join(';')};--font:${FONTS[s.font]||FONTS.system};--radius:${Number(s.radius)||0}px}\n${s.css}`);};
