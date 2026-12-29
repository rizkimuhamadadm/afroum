const crypto=require('node:crypto');
const {q,one,run,settings}=require('./db');
const h=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex'),rand=()=>crypto.randomBytes(32).toString('hex');
const cookie=(req,k)=>(req.headers.cookie||'').split('; ').find(c=>c.startsWith(k+'='))?.slice(k.length+1)||'';
const setCookie=(res,k,v,age)=>res.append('Set-Cookie',`${k}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.NODE_ENV==='production'?'; Secure':''}`);
// Escape first, then add a few safe formats
const rich=s=>h(s).replace(/(https?:\/\/(?:[^\s<&]|&#38;)+)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|^&#62; ?(.*)$/gm,(m,url,b,i,qt)=>url?`<a href="${url}" rel="nofollow noopener">${url}</a>`:b?`<strong>${b}</strong>`:i?`<em>${i}</em>`:`<blockquote>${qt}</blockquote>`);
const form=(req,action,inner)=>`<form method="post" action="${action}"><input type="hidden" name="_csrf" value="${req.csrf}">${inner}</form>`;
const fs=require('node:fs'),path=require('node:path');
const layout=fs.readFileSync(path.join(__dirname,'views/layout.html'),'utf8');
const menu=req=>{const all=q('SELECT * FROM nav_items ORDER BY position,id').filter(i=>!i.visible||(i.visible==='member'?req.user:req.can(i.visible)));
 const link=i=>`<a href="${h(i.url)}">${h(i.label)}</a>`;
 return all.filter(i=>!i.parent_id).map(i=>{const kids=all.filter(k=>k.parent_id===i.id);return kids.length?`<details><summary>${h(i.label)}</summary><div>${link(i)}${kids.map(link).join('')}</div></details>`:link(i);}).join('');};
const page=(req,res,title,body)=>{const nav=`<a class="brand" href="/">${settings().logo?`<img src="/uploads/${settings().logo}" alt="${h(settings().name)}">`:h(settings().name)}</a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-links">Menu</button><nav id="site-links" class="site-links" aria-label="Main navigation">${menu(req)}${req.user?'<a href="/bookmarks">Bookmarks</a><a href="/settings">Settings</a><a href="/notifications">Notifications ('+one('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND seen=0',req.user.id).n+')</a>'+(req.can('reports')?'<a href="/reports">Reports</a>':''):''}${req.can('admin')?'<a href="/admin">Admin</a>':''}${req.user?`<span class="account-name">${h(req.user.username)} (${h(req.user.role)})</span>${form(req,'/logout','<button>Log out</button>')}`:'<a href="/login">Log in</a><a href="/register">Register</a>'}</nav>`;
 const s=settings(),v={title:h(title),nav,favicon:`<link rel="icon" href="${s.favicon?'/uploads/'+h(s.favicon):'/favicon.svg'}">`,description:h(res.locals.description||s.footer),footer:h(s.footer),body:(req.path==='/'&&s.announcement?`<div class="post">${h(s.announcement)}</div>`:'')+body};res.send(layout.replace(/\{\{(\w+)\}\}/g,(_,k)=>v[k]));};
const need=p=>(req,res,next)=>req.can(p)?next():res.status(403).send('You do not have permission.');
const log=(req,a)=>run('INSERT INTO admin_logs(user_id,action) VALUES(?,?)',req.user.id,a);
const text=(v,min,max)=>{v=String(v??'').trim();return v.length>=min&&v.length<=max?v:null;};

const setup=app=>{app.use((req,res,next)=>{
 res.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
 const u=one('SELECT u.*,s.csrf,s.admin_until,r.priority,r.name role FROM sessions s JOIN users u ON u.id=s.user_id JOIN roles r ON r.id=u.role_id WHERE s.token=? AND s.expires>?',sha(cookie(req,'sid')),Date.now());
 req.user=u;req.can=p=>!!u&&!(p==='post'&&process.env.REQUIRE_VERIFY==='1'&&u.email&&!u.verified)&&!(u.suspended_until>Date.now())&&!!one('SELECT 1 FROM role_permissions WHERE role_id=? AND perm=?',u.role_id,p);
 let c=u?.csrf||cookie(req,'csrf');if(!c){c=rand();setCookie(res,'csrf',c,86400);}req.csrf=c;
 if(req.method==='POST'&&req.body?._csrf!==c)return res.status(403).send('Form expired. Reload and try again.');
 next();});
};
module.exports={rich,h,sha,rand,cookie,setCookie,form,page,need,log,text,setup};
