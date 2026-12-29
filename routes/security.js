const bcrypt=require('bcryptjs');
const {q,one,run}=require('../db');
const {h,sha,cookie,form,page,need,log,text}=require('../lib');
const totp=require('../totp');
const {limit}=require('./auth');
const signedIn=(req,res,next)=>req.user?next():res.redirect('/login');
const code='<input name="code" inputmode="numeric" placeholder="6-digit code">';
module.exports=app=>{
app.get('/admin/login',need('admin'),(req,res)=>page(req,res,'Admin login',`<h1>Confirm it’s you</h1>${form(req,'/admin/login',`<input type="password" name="password" placeholder="Password" required> ${req.user.totp?code:''} <button>Open admin panel</button>`)}`));
app.post('/admin/login',need('admin'),limit,(req,res)=>{
 if(!bcrypt.compareSync(String(req.body.password||''),req.user.hash)||(req.user.totp&&!totp.use(req.user,req.body.code))){log(req,'failed admin login');return res.status(401).send('Wrong password or code.');}
 run('UPDATE sessions SET admin_until=? WHERE token=?',Date.now()+18e5,sha(cookie(req,'sid')));log(req,'opened the admin panel');res.redirect('/admin');});

app.get('/2fa',signedIn,(req,res)=>{let body;
 if(req.user.totp)body=`<p>Two-factor authentication is on.</p>${form(req,'/2fa/off',`<input type="password" name="password" placeholder="Password" required> ${code} <button>Turn off</button>`)}`;
 else{const s=req.user.totp_pending||totp.secret();run('UPDATE users SET totp_pending=? WHERE id=?',s,req.user.id);
  body=`<p>Add this key to your authenticator app (time-based), then enter the code it shows.</p><div class="post">${s}</div>${form(req,'/2fa/on',code+' <button>Turn on</button>')}`;}
 page(req,res,'Two-factor authentication','<h1>Two-factor authentication</h1>'+body);});
app.post('/2fa/on',signedIn,limit,(req,res)=>{const s=req.user.totp_pending,t=s&&!req.user.totp&&totp.match(s,req.body.code);if(!t)return res.status(400).send('That code is not right. Go back and try the newest one.');
 run('UPDATE users SET totp=?,totp_pending=NULL,totp_step=? WHERE id=?',s,t,req.user.id);res.redirect('/2fa');});
app.post('/2fa/off',signedIn,limit,(req,res)=>{if(!req.user.totp||!bcrypt.compareSync(String(req.body.password||''),req.user.hash)||!totp.use(req.user,req.body.code))return res.status(401).send('Wrong password or code.');
 run('UPDATE users SET totp=NULL WHERE id=?',req.user.id);res.redirect('/2fa');});

const target=(req,res,next)=>{req.target=one('SELECT u.id,u.username,u.suspended_until,r.name role,r.priority FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?',req.params.id);
 req.target&&req.target.id!==req.user.id&&req.target.priority<req.user.priority?next():res.status(403).send('You can only manage members ranked below you.');};
const guard=[need('admin'),need('manage_users'),target];
app.get('/admin/users/:id',...guard,(req,res)=>{const u=req.target,at=`/admin/users/${u.id}`;
 page(req,res,u.username,`<h1>${h(u.username)}</h1><p>${h(u.role)}${u.suspended_until>Date.now()?', suspended until '+new Date(u.suspended_until).toISOString().slice(0,16)+' UTC':''}</p>${form(req,at+'/warn','<input name="reason" placeholder="Warning reason" required> <button>Send warning</button>')}${form(req,at+'/suspend','<input type="number" name="days" min="0" max="365" value="7"> days (0 lifts it) <button>Suspend</button>')}${form(req,at+'/delete','<button data-confirm="Delete this account for good? Posts stay under an anonymous name.">Delete account</button>')}<h2>Warnings</h2>${q('SELECT * FROM warnings WHERE user_id=? ORDER BY id DESC',u.id).map(w=>`<div class="row"><span>${h(w.reason)}</span><span>${w.created}</span></div>`).join('')||'<p>None.</p>'}`);});
app.post('/admin/users/:id/warn',...guard,(req,res)=>{const r=text(req.body.reason,3,300);if(!r)return res.status(400).send('Reason needs 3-300 characters.');
 run('INSERT INTO warnings(user_id,by_id,reason) VALUES(?,?,?)',req.target.id,req.user.id,r);run('INSERT INTO notifications(user_id,message) VALUES(?,?)',req.target.id,'You received a warning: '+r);log(req,'warned '+req.target.username);res.redirect('/admin/users/'+req.target.id);});
app.post('/admin/users/:id/suspend',...guard,(req,res)=>{const d=Number(req.body.days);if(!Number.isInteger(d)||d<0||d>365)return res.status(400).send('Days must be 0-365.');
 run('UPDATE users SET suspended_until=? WHERE id=?',d?Date.now()+d*864e5:0,req.target.id);log(req,`suspended ${req.target.username} for ${d} days`);res.redirect('/admin/users/'+req.target.id);});
app.post('/admin/users/:id/delete',...guard,(req,res)=>{const id=req.target.id;
 run("UPDATE users SET username=?,hash='',bio='',signature='',email=NULL,verified=0,avatar=NULL,cover=NULL,totp=NULL,totp_pending=NULL,role_id=(SELECT id FROM roles WHERE name='Banned') WHERE id=?",'deleted_'+id,id);
 for(const t of ['sessions','notifications','marks','warnings','email_tokens'])run(`DELETE FROM ${t} WHERE user_id=?`,id);log(req,'deleted account '+req.target.username);res.redirect('/admin/users');});
};
