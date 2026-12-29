const {q,one,run,settings}=require('../db');
const {h,form,page,need,log,text}=require('../lib');
const LOCKED=['Founder','Member','Banned']; // the code relies on these names
module.exports=app=>{
const view=(req,res,title,body)=>page(req,res,title,`<div class="admin"><nav><a href="/admin">Dashboard</a><a href="/admin/users">Members</a><a href="/admin/roles">Roles</a><a href="/admin/forums">Forums</a><a href="/admin/settings">Settings</a><a href="/admin/pages">Pages</a><a href="/admin/nav">Menu</a><a href="/admin/theme">Appearance</a><a href="/admin/backups">Backups</a></nav><div><h1>${title}</h1>${body}</div></div>`);
const guard=p=>[need('admin'),need(p)];
const bad=(res,m)=>res.status(403).send(m);
app.get('/admin',need('admin'),(req,res)=>{const n=t=>one(`SELECT COUNT(*) n FROM ${t}`).n;
 view(req,res,'Dashboard',`<p>${n('users')} members, ${n('threads')} threads, ${n('posts')} posts</p><h2>Recent admin activity</h2>${q('SELECT l.*,u.username FROM admin_logs l JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 20').map(l=>`<div class="row"><span>${h(l.username)} ${h(l.action)}</span><span>${l.created}</span></div>`).join('')||'<p>Nothing yet.</p>'}`);});

app.get('/admin/users',...guard('manage_roles'),(req,res)=>{const roles=q('SELECT * FROM roles WHERE priority<? ORDER BY priority DESC',req.user.priority);
 const users=q('SELECT u.id,u.username,u.role_id,r.name role,r.priority FROM users u JOIN roles r ON r.id=u.role_id WHERE instr(lower(u.username),lower(?))>0 OR ?=\'\' ORDER BY u.id DESC LIMIT 50',String(req.query.q||''),String(req.query.q||''));
 view(req,res,'Members',`<form><input name="q" placeholder="Username" value="${h(req.query.q)}"> <button>Search</button></form><p>Choose Banned to ban a member, or Member to unban.</p>${users.map(u=>`<div class="row"><span><a href="/admin/users/${u.id}">${h(u.username)}</a> (${h(u.role)})</span>${u.priority<req.user.priority?form(req,'/admin/role',`<input type="hidden" name="username" value="${h(u.username)}"><select name="role">${roles.map(r=>`<option value="${r.id}"${r.id===u.role_id?' selected':''}>${h(r.name)}</option>`).join('')}</select> <button>Change role</button>`):''}</div>`).join('')}`);});
app.post('/admin/role',...guard('manage_roles'),(req,res)=>{const u=one('SELECT u.*,r.priority FROM users u JOIN roles r ON r.id=u.role_id WHERE username=?',String(req.body.username||'')),r=one('SELECT * FROM roles WHERE id=?',String(req.body.role||''));
 if(!u||!r||u.id===req.user.id||u.priority>=req.user.priority||r.priority>=req.user.priority)return bad(res,'You can only change members below you to roles below yours.');
 if(one('SELECT 1 FROM role_permissions WHERE role_id=? AND perm NOT IN(SELECT perm FROM role_permissions WHERE role_id=?)',r.id,req.user.role_id))return bad(res,'That role has permissions you do not have.');
 run('UPDATE users SET role_id=? WHERE id=?',r.id,u.id);log(req,`set ${u.username} to ${r.name}`);res.redirect('/admin/users');});

const mine=req=>q('SELECT perm FROM role_permissions WHERE role_id=?',req.user.role_id).map(x=>x.perm);
const fields=(req,r={})=>{const has=r.id?q('SELECT perm FROM role_permissions WHERE role_id=?',r.id).map(x=>x.perm):[];
 return `<input name="name" value="${h(r.name)}" placeholder="Role name" required${LOCKED.includes(r.name)?' readonly':''}> <input type="color" name="color" value="${h(r.color||'#c9d1dc')}"> <input type="number" name="priority" min="0" max="${req.user.priority-1}" value="${r.priority??20}"><br>${mine(req).map(p=>`<label><input type="checkbox" name="p_${p}"${has.includes(p)?' checked':''}> ${p.replace('_',' ')}</label> `).join('')}`;};
app.get('/admin/roles',...guard('manage_roles'),(req,res)=>view(req,res,'Roles',`${q('SELECT * FROM roles WHERE priority<? ORDER BY priority DESC',req.user.priority).map(r=>`<div class="post">${form(req,'/admin/roles/'+r.id,`${fields(req,r)}<br><button>Save role</button> ${LOCKED.includes(r.name)?'':'<button name="remove" value="1" data-confirm="Delete this role?">Delete role</button>'}`)}</div>`).join('')}<h2>New role</h2>${form(req,'/admin/roles/new',fields(req)+'<br><button>Create role</button>')}`));
app.post('/admin/roles/:id',...guard('manage_roles'),(req,res)=>{const b=req.body,old=req.params.id==='new'?null:one('SELECT * FROM roles WHERE id=?',req.params.id);
 if(req.params.id!=='new'&&(!old||old.priority>=req.user.priority))return bad(res,'That role is not below yours.');
 if(old&&b.remove){if(LOCKED.includes(old.name)||one('SELECT 1 FROM users WHERE role_id=?',old.id))return bad(res,'Built-in roles and roles with members cannot be deleted.');
  run('DELETE FROM roles WHERE id=?',old.id);log(req,'deleted role '+old.name);return res.redirect('/admin/roles');}
 const name=old&&LOCKED.includes(old.name)?old.name:text(b.name,2,30),pr=Number(b.priority);
 if(!name||!/^#[0-9a-f]{6}$/i.test(b.color)||!Number.isInteger(pr)||pr<0||pr>=req.user.priority)return bad(res,'Check the name, color and priority (must be below yours).');
 if(one('SELECT 1 FROM roles WHERE name=? AND id<>?',name,old?.id||0))return bad(res,'That role name is taken.');
 let id=old?.id;
 if(old)run('UPDATE roles SET name=?,color=?,priority=? WHERE id=?',name,b.color,pr,id);else id=run('INSERT INTO roles(name,color,priority) VALUES(?,?,?)',name,b.color,pr).lastInsertRowid;
 for(const p of mine(req)){run('DELETE FROM role_permissions WHERE role_id=? AND perm=?',id,p);if(b['p_'+p])run('INSERT INTO role_permissions VALUES(?,?)',id,p);}
 log(req,'saved role '+name);res.redirect('/admin/roles');});

app.get('/admin/settings',...guard('settings'),(req,res)=>{const s=settings();view(req,res,'Settings',`${req.query.saved?'<p>Settings saved.</p>':''}${form(req,'/admin/settings',`<p>Website name<br><input name="name" value="${h(s.name)}" required></p><p>Accent color<br><input type="color" name="accent" value="${h(s.accent)}"></p><p>Footer<br><input name="footer" value="${h(s.footer)}"></p><p>Homepage announcement<br><textarea name="announcement">${h(s.announcement)}</textarea></p><label><input type="checkbox" name="registration"${s.registration?' checked':''}> Allow registration</label> <label><input type="checkbox" name="maintenance"${s.maintenance?' checked':''}> Maintenance mode</label><br><button>Save settings</button>`)}`);});
app.post('/admin/settings',...guard('settings'),(req,res)=>{const b=req.body,name=text(b.name,2,40);if(!name||!/^#[0-9a-f]{6}$/i.test(b.accent))return bad(res,'Check the name and color.');
 const v={name,accent:b.accent,footer:String(b.footer||'').slice(0,200),announcement:String(b.announcement||'').slice(0,1000),registration:b.registration?'1':'',maintenance:b.maintenance?'1':''};
 for(const [k,x] of Object.entries(v))run('INSERT OR REPLACE INTO settings VALUES(?,?)',k,x);log(req,'updated website settings');res.redirect('/admin/settings?saved=1');});
app.get('/admin/forums',...guard('manage_forums'),(req,res)=>view(req,res,'Forums',`${q('SELECT * FROM categories ORDER BY position,id').map(c=>`<div class="post">${form(req,'/admin/forums/'+c.id,`<input name="name" value="${h(c.name)}" required> Order <input type="number" name="position" value="${c.position}"><br>${[['view_min','Who can see'],['post_min','Who can start threads'],['reply_min','Who can reply']].map(([k,l])=>`${l} <select name="${k}">${[[0,'Everyone'],[1,'Members'],[50,'Staff'],[80,'Administrators']].map(([v,n])=>`<option value="${v}"${v===c[k]?' selected':''}>${n}</option>`).join('')}</select> `).join('')}<br> <button>Save</button> <button name="remove" value="1" data-confirm="Delete this forum and all its threads?">Delete</button>`)}</div>`).join('')}<h2>Add forum</h2>${form(req,'/admin/category','<input name="name" placeholder="Forum name" required> <button>Add forum</button>')}`));
app.post('/admin/category',...guard('manage_forums'),(req,res)=>{const n=text(req.body.name,3,60);if(!n)return bad(res,'Name needs 3-60 characters.');run("INSERT INTO categories(name,description,position) VALUES(?,'',(SELECT COALESCE(MAX(position),0)+1 FROM categories))",n);log(req,'added forum '+n);res.redirect('/admin/forums');});
app.post('/admin/forums/:id',...guard('manage_forums'),(req,res)=>{const c=one('SELECT * FROM categories WHERE id=?',req.params.id),n=text(req.body.name,3,60),pos=parseInt(req.body.position);
 if(!c)return res.sendStatus(404);
 if(req.body.remove){run('DELETE FROM categories WHERE id=?',c.id);log(req,'deleted forum '+c.name);}
 else{if(!n||Number.isNaN(pos))return bad(res,'Check the name and order.');const lv=['view_min','post_min','reply_min'].map(k=>req.body[k]===undefined?c[k]:Number(req.body[k]));if(lv.some(v=>![0,1,50,80].includes(v)))return bad(res,'Choose a level from the list.');
 run('UPDATE categories SET name=?,position=?,view_min=?,post_min=?,reply_min=? WHERE id=?',n,pos,...lv,c.id);log(req,'edited forum '+n);}
 res.redirect('/admin/forums');});
};
