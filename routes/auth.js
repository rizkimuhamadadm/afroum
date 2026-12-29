const bcrypt=require('bcryptjs');
const {q,one,run}=require('../db');
const {h,sha,rand,cookie,setCookie,form,page,need,log,text}=require('../lib');
const mail=require('../mail');
const hits=new Map();
const limit=(req,res,next)=>{const key=req.ip+req.path.toLowerCase().replace(/\/+$/,''),now=Date.now(),a=(hits.get(key)||[]).filter(t=>now-t<9e5);if(a.length>=10)return res.status(429).send('Too many attempts. Wait 15 minutes.');a.push(now);hits.set(key,a);next();};
const start=(res,id)=>{const t=rand();run('INSERT INTO sessions(token,user_id,csrf,expires) VALUES(?,?,?,?)',sha(t),id,rand(),Date.now()+864e5);setCookie(res,'sid',t,86400);res.redirect('/');};
module.exports=app=>{
for(const [path,label] of [['/login','Log in'],['/register','Register']])app.get(path,(req,res)=>page(req,res,label,`<h1>${label}</h1>${form(req,path,`<input name="username" placeholder="Username" required><br><input type="password" name="password" placeholder="Password (8+ characters)" required><br>${path==='/login'?'<input name="code" inputmode="numeric" placeholder="2FA code (if enabled)"><br>':'<input type="email" name="email" placeholder="Email" required><br>'}<button>${label}</button>`)}<p><a href="/forgot">Forgot password?</a></p>`));
app.post('/register',limit,(req,res)=>{const email=mail.clean(req.body.email);if(!email)return res.status(400).send('Enter a valid email address.');const name=text(req.body.username,3,20),pw=String(req.body.password||'');
 if(!name||!/^\w+$/.test(name)||/^deleted_/i.test(name)||pw.length<8||pw.length>72)return res.status(400).send('Username: 3-20 letters, numbers or _. Password: 8-72 characters.');
 if(one('SELECT 1 FROM users WHERE username=?',name))return res.status(400).send('That username is taken.');
 const id=run("INSERT INTO users(username,hash,role_id) VALUES(?,?,(SELECT id FROM roles WHERE name='Member'))",name,bcrypt.hashSync(pw,12)).lastInsertRowid;run('UPDATE users SET email=? WHERE id=?',email,id);mail.send(id,email,'verify');start(res,id);});
app.post('/login',limit,(req,res)=>{const u=one('SELECT * FROM users WHERE username=?',String(req.body.username||''));
 if(!u||!bcrypt.compareSync(String(req.body.password||''),u.hash))return res.status(401).send('Wrong username or password.');
 if(u.totp&&!require('../totp').use(u,req.body.code))return res.status(401).send('Enter the current 6-digit code from your authenticator app.');start(res,u.id);});
app.post('/logout',(req,res)=>{run('DELETE FROM sessions WHERE token=?',sha(cookie(req,'sid')));setCookie(res,'sid','',0);res.redirect('/');});

};
module.exports.limit=limit;module.exports.start=start;
