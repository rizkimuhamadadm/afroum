const {q,one,run}=require('../db');
const {h,form,page,need,log,text}=require('../lib');
const signedIn=(req,res,next)=>req.user?next():res.redirect('/login');
module.exports=app=>{
app.get('/notifications',signedIn,(req,res)=>{const list=q('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50',req.user.id);
 page(req,res,'Notifications',`<h1>Notifications</h1>${form(req,'/notifications/read','<button>Mark all as read</button>')}${list.map(n=>`<div class="row"><a href="/notifications/${n.id}">${n.seen?h(n.message):`<b>${h(n.message)}</b>`}</a><span>${n.created}</span></div>`).join('')||'<p>No notifications yet.</p>'}`);});
app.get('/notifications/:id',signedIn,(req,res)=>{const n=one('SELECT * FROM notifications WHERE id=? AND user_id=?',req.params.id,req.user.id);if(!n)return res.sendStatus(404);
 run('UPDATE notifications SET seen=1 WHERE id=?',n.id);res.redirect(n.thread_id?'/t/'+n.thread_id:'/notifications');});
app.post('/notifications/read',signedIn,(req,res)=>{run('UPDATE notifications SET seen=1 WHERE user_id=?',req.user.id);res.redirect('/notifications');});

app.get('/p/:id/report',need('post'),(req,res)=>{const p=one('SELECT id,body FROM posts WHERE id=?',req.params.id);if(!p)return res.sendStatus(404);
 page(req,res,'Report post',`<h1>Report post</h1><div class="post">${h(p.body)}</div>${form(req,`/p/${p.id}/report`,'<textarea name="reason" placeholder="What is wrong with this post?" required></textarea><button>Send report</button>')}`);});
app.post('/p/:id/report',need('post'),(req,res)=>{const p=one('SELECT * FROM posts WHERE id=?',req.params.id),reason=text(req.body.reason,5,500);
 if(!p||!reason)return res.status(400).send('Write a reason of 5-500 characters.');
 if(!one("SELECT 1 FROM reports WHERE post_id=? AND user_id=? AND status='open'",p.id,req.user.id))run('INSERT INTO reports(post_id,user_id,reason) VALUES(?,?,?)',p.id,req.user.id,reason);
 res.redirect('/t/'+p.thread_id);});
app.get('/reports',need('reports'),(req,res)=>{const list=q("SELECT r.*,p.body,p.thread_id,a.username author,u.username reporter FROM reports r JOIN posts p ON p.id=r.post_id JOIN users a ON a.id=p.user_id JOIN users u ON u.id=r.user_id JOIN threads t ON t.id=p.thread_id JOIN categories c ON c.id=t.category_id WHERE c.view_min<=? ORDER BY r.status='open' DESC,r.id DESC LIMIT 50",req.level);
 page(req,res,'Reports',`<h1>Reports</h1>${list.map(r=>`<div class="post"><b>${h(r.reporter)}</b> reported ${h(r.author)} (${r.status})\n${h(r.reason)}\n<blockquote>${h(r.body)}</blockquote><a href="/t/${r.thread_id}">Open thread</a>${r.status==='open'?form(req,'/reports/'+r.id,'<button name="status" value="resolved">Resolve</button> <button name="status" value="rejected">Reject</button>'):''}</div>`).join('')||'<p>No reports.</p>'}`);});
app.post('/reports/:id',need('reports'),(req,res)=>{const s=req.body.status;if(!['resolved','rejected'].includes(s))return res.sendStatus(400);
 if(run("UPDATE reports SET status=? WHERE id=? AND status='open'",s,req.params.id).changes)log(req,`${s} report ${Number(req.params.id)}`);res.redirect('/reports');});
};
