const bcrypt=require('bcryptjs');
const {q,one,run,settings}=require('../db');
const {h,sha,rand,cookie,setCookie,form,page,need,log,text}=require('../lib');
module.exports=app=>{
app.get('/',(req,res)=>{const n=t=>one(`SELECT COUNT(*) n FROM ${t}`).n;
 const groups={Information:['Server Announcements'],Support:['General Support','Bug Reports','Ban Appeals'],Roleplay:['Character Stories','Factions']};
 const cats=q(`SELECT c.*,(SELECT COUNT(*) FROM threads WHERE category_id=c.id) tc,(SELECT COUNT(*) FROM posts p JOIN threads t ON t.id=p.thread_id WHERE t.category_id=c.id) pc FROM categories c WHERE c.view_min<=? ORDER BY position`,req.level);
 const last=id=>one('SELECT t.id,t.title,u.username,p.created FROM posts p JOIN threads t ON t.id=p.thread_id JOIN users u ON u.id=p.user_id WHERE t.category_id=? ORDER BY p.id DESC LIMIT 1',id);
 const group=c=>Object.keys(groups).find(g=>groups[g].includes(c.name))||'Community';
 const nodes=['Information','Community','Support','Roleplay'].map(g=>{const l=cats.filter(c=>group(c)===g);return l.length?`<section><h2 class="bar">${g}</h2>${l.map(c=>{const p=last(c.id);return `<div class="node"><i>💬</i><a href="/c/${c.id}">${h(c.name)}</a><small>${c.tc} threads<br>${c.pc} posts</small><small>${p?`<a href="/t/${p.id}">${h(p.title)}</a><br>${h(p.username)}, ${p.created.slice(0,10)}`:'No posts yet'}</small></div>`}).join('')}</section>`:''}).join('');
 const box=(t,x)=>`<section><h2 class="bar">${t}</h2><div class="box">${x}</div></section>`;
 const who=w=>q(`SELECT DISTINCT u.username,r.color FROM users u JOIN roles r ON r.id=u.role_id ${w}`).map(u=>`<b style="color:${u.color}">${h(u.username)}</b>`).join(', ')||'Nobody yet';
 const s=settings();
 page(req,res,'Forums',`<section class="hero"><div class="hero-copy"><p class="eyebrow">YOUR COMMUNITY, YOUR STORIES</p><h1>Welcome to ${h(s.name)}</h1><p>Meet the community, catch up on conversations, and share what’s happening.</p><div class="hero-actions"><a class="button-link" href="/new">Explore what’s new</a><a class="button-link secondary" href="${req.user?'/members':'/register'}">${req.user?'Meet the members':'Join the community'}</a></div></div><div class="hero-stats"><div><strong>${n('users')}</strong><span>Members</span></div><div><strong>${n('threads')}</strong><span>Threads</span></div><div><strong>${n('posts')}</strong><span>Posts</span></div></div></section><div class="cols"><div>${nodes}</div><aside>${box('Staff',who('WHERE r.priority>=50'))}${box('Signed in',who(`JOIN sessions s ON s.user_id=u.id WHERE s.expires>${Date.now()}`))}${box('Latest posts',q('SELECT t.id,t.title,u.username FROM posts p JOIN threads t ON t.id=p.thread_id JOIN users u ON u.id=p.user_id JOIN categories c ON c.id=t.category_id WHERE c.view_min<=? ORDER BY p.id DESC LIMIT 5',req.level).map(p=>`<p><a href="/t/${p.id}">${h(p.title)}</a><br>by ${h(p.username)}</p>`).join('')||'No posts yet')}${box('Forum statistics',`Threads: ${n('threads')}<br>Posts: ${n('posts')}<br>Members: ${n('users')}`)}</aside></div>`);});

};
