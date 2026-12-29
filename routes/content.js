const {q,one,run}=require('../db');
const {h,rich,form,page,need,log,text}=require('../lib');
const guard=[need('admin'),need('pages')];
const view=(req,res,title,body)=>page(req,res,title,`<p><a href="/admin">Back to dashboard</a></p><h1>${title}</h1>${body}`);
const bad=(res,m)=>res.status(400).send(m);
const del='<button name="remove" value="1" data-confirm="Delete this for good?">Delete</button>';
module.exports=app=>{
app.get('/page/:slug',(req,res)=>{const p=one('SELECT * FROM pages WHERE slug=?',req.params.slug);if(!p||(!p.published&&!req.can('pages')))return res.status(404).send('Page not found.');
 res.locals.description=p.description;page(req,res,p.title,`<h1>${h(p.title)}</h1>${p.published?'':'<p>Draft: only page editors can see this.</p>'}<div class="post">${rich(p.body)}</div>`);});

const pageForm=(req,p={})=>form(req,'/admin/pages/'+(p.id||'new'),`<input name="title" placeholder="Title" value="${h(p.title)}" required> <input name="slug" placeholder="address-like-this" value="${h(p.slug)}" required><br><input name="description" placeholder="Search engine description" value="${h(p.description)}" maxlength="160"><textarea name="body" required>${h(p.body)}</textarea><label><input type="checkbox" name="published"${p.published?' checked':''}> Published</label> <button>Save page</button> ${p.id?del:''}`);
app.get('/admin/pages',...guard,(req,res)=>view(req,res,'Pages',`${q('SELECT * FROM pages ORDER BY title').map(p=>`<details class="post"><summary>${h(p.title)} (/page/${h(p.slug)})</summary><a href="/page/${h(p.slug)}">Preview</a>${pageForm(req,p)}</details>`).join('')}<h2>New page</h2>${pageForm(req)}`));
app.post('/admin/pages/:id',...guard,(req,res)=>{const b=req.body,id=req.params.id;
 if(b.remove){run('DELETE FROM pages WHERE id=?',id);log(req,'deleted a page');return res.redirect('/admin/pages');}
 const title=text(b.title,2,100),slug=text(b.slug,1,60),body=text(b.body,1,20000);
 if(!title||!body||!/^[a-z0-9-]+$/.test(slug||''))return bad(res,'Add a title and text. The address may use a-z, 0-9 and hyphens.');
 if(one('SELECT 1 FROM pages WHERE slug=? AND id<>?',slug,id==='new'?0:id))return bad(res,'That address is already used.');
 const v=[slug,title,body,String(b.description||'').slice(0,160),b.published?1:0];
 if(id==='new')run('INSERT INTO pages(slug,title,body,description,published) VALUES(?,?,?,?,?)',...v);else run('UPDATE pages SET slug=?,title=?,body=?,description=?,published=? WHERE id=?',...v,id);
 log(req,'saved page '+slug);res.redirect('/admin/pages');});

const perms=()=>['','member',...q('SELECT DISTINCT perm FROM role_permissions ORDER BY perm').map(x=>x.perm)];
const navForm=(req,i={})=>{const tops=q('SELECT * FROM nav_items WHERE parent_id IS NULL AND id<>? ORDER BY position',i.id||0);
 return form(req,'/admin/nav/'+(i.id||'new'),`<input name="label" placeholder="Label" value="${h(i.label)}" required> <input name="url" placeholder="/page/name or https://" value="${h(i.url)}" required> Order <input type="number" name="position" value="${i.position??10}"><br>Under <select name="parent"><option value="">Top level</option>${tops.map(t=>`<option value="${t.id}"${t.id===i.parent_id?' selected':''}>${h(t.label)}</option>`).join('')}</select> Visible to <select name="visible">${perms().map(p=>`<option value="${p}"${p===(i.visible||'')?' selected':''}>${p||'everyone'}</option>`).join('')}</select> <button>Save item</button> ${i.id?del:''}`);};
app.get('/admin/nav',...guard,(req,res)=>view(req,res,'Menu',`${q('SELECT * FROM nav_items ORDER BY position,id').map(i=>`<div class="post">${navForm(req,i)}</div>`).join('')}<h2>New item</h2>${navForm(req)}`));
app.post('/admin/nav/:id',...guard,(req,res)=>{const b=req.body,id=req.params.id;
 if(b.remove){run('DELETE FROM nav_items WHERE id=?',id);log(req,'deleted a menu item');return res.redirect('/admin/nav');}
 const label=text(b.label,1,30),url=text(b.url,1,200),pos=parseInt(b.position),parent=Number(b.parent)||null;
 if(!label||!url||!/^(\/(?![\/\\])|https:\/\/)/.test(url)||Number.isNaN(pos)||!perms().includes(b.visible))return bad(res,'Check the label, order and link (start with / or https://).');
 if(parent&&(parent===Number(id)||!one('SELECT 1 FROM nav_items WHERE id=? AND parent_id IS NULL',parent)||one('SELECT 1 FROM nav_items WHERE parent_id=?',id)))return bad(res,'Menus can only be one level deep.');
 const v=[label,url,pos,parent,b.visible];
 if(id==='new')run('INSERT INTO nav_items(label,url,position,parent_id,visible) VALUES(?,?,?,?,?)',...v);else run('UPDATE nav_items SET label=?,url=?,position=?,parent_id=?,visible=? WHERE id=?',...v,id);
 log(req,'saved menu item '+label);res.redirect('/admin/nav');});
};
