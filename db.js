const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(process.env.DB||'forum.db');
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS roles(id INTEGER PRIMARY KEY,name TEXT UNIQUE,color TEXT,priority INT);
CREATE TABLE IF NOT EXISTS role_permissions(role_id INT REFERENCES roles ON DELETE CASCADE,perm TEXT,PRIMARY KEY(role_id,perm));
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE COLLATE NOCASE,hash TEXT,role_id INT REFERENCES roles,joined TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INT REFERENCES users ON DELETE CASCADE,csrf TEXT,expires INT);
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY,name TEXT,description TEXT,position INT);
CREATE TABLE IF NOT EXISTS threads(id INTEGER PRIMARY KEY,category_id INT REFERENCES categories ON DELETE CASCADE,user_id INT REFERENCES users,title TEXT,views INT DEFAULT 0,pinned INT DEFAULT 0,locked INT DEFAULT 0);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,thread_id INT REFERENCES threads ON DELETE CASCADE,user_id INT REFERENCES users,body TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS admin_logs(id INTEGER PRIMARY KEY,user_id INT,action TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
db.exec('CREATE TABLE IF NOT EXISTS reactions(post_id INT REFERENCES posts ON DELETE CASCADE,user_id INT REFERENCES users ON DELETE CASCADE,PRIMARY KEY(post_id,user_id))');
for(const c of ['bio','signature'])try{db.exec(`ALTER TABLE users ADD ${c} TEXT DEFAULT ''`)}catch(e){if(!/duplicate column/.test(e.message))throw e;}
const q=(s,...a)=>db.prepare(s).all(...a),one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
if(!one('SELECT 1 FROM roles')){
 for(const [n,c,p,perms] of [['Founder','#ffb02e',100,'post lock pin delete_posts manage_forums manage_roles admin'],['Administrator','#ff6b6b',80,'post lock pin delete_posts manage_forums manage_roles admin'],['Moderator','#5cc8ff',50,'post lock pin delete_posts'],['Member','#c9d1dc',10,'post'],['Banned','#777777',0,'']]){
  const id=run('INSERT INTO roles(name,color,priority) VALUES(?,?,?)',n,c,p).lastInsertRowid;
  for(const x of perms.split(' ').filter(Boolean))run('INSERT INTO role_permissions VALUES(?,?)',id,x);}
 ['Server Announcements','General Discussion','General Support','Bug Reports','Ban Appeals','Character Stories','Factions','Suggestions'].forEach((n,i)=>run('INSERT INTO categories(name,description,position) VALUES(?,?,?)',n,'',i));
}
if(process.argv[2]==='make-founder'){const r=run("UPDATE users SET role_id=(SELECT id FROM roles WHERE name='Founder') WHERE username=?",process.argv[3]||'');console.log(r.changes?'Done':'No such user');process.exit();}

db.exec(`CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,user_id INT REFERENCES users ON DELETE CASCADE,thread_id INT REFERENCES threads ON DELETE CASCADE,message TEXT,seen INT DEFAULT 0,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY,post_id INT REFERENCES posts ON DELETE CASCADE,user_id INT REFERENCES users ON DELETE CASCADE,reason TEXT,status TEXT DEFAULT 'open',created TEXT DEFAULT CURRENT_TIMESTAMP);`);
if(one('PRAGMA user_version').user_version<1){db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'reports' FROM roles WHERE name IN('Founder','Administrator','Moderator');PRAGMA user_version=1`);}
db.exec(`CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS marks(user_id INT REFERENCES users ON DELETE CASCADE,thread_id INT REFERENCES threads ON DELETE CASCADE,kind TEXT,PRIMARY KEY(user_id,thread_id,kind));`);
if(one('PRAGMA user_version').user_version<2){db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'settings' FROM roles WHERE name IN('Founder','Administrator');PRAGMA user_version=2`);}
const defaults={name:'Los Santos RP',accent:'#ffb02e',footer:'Los Santos RP community forum',announcement:'',maintenance:'',registration:'1',bg:'#161b24',surface:'#1f2633',text:'#dde3ec',second:'#12684a',font:'system',radius:'4',css:'',logo:'',favicon:''};
const settings=()=>({...defaults,...Object.fromEntries(q('SELECT * FROM settings').map(x=>[x.key,x.value]))});
for(const c of ['users ADD totp TEXT','users ADD totp_pending TEXT','users ADD totp_step INT DEFAULT 0','users ADD suspended_until INT DEFAULT 0','sessions ADD admin_until INT DEFAULT 0'])try{db.exec('ALTER TABLE '+c)}catch(e){if(!/duplicate column/.test(e.message))throw e;}
db.exec('CREATE TABLE IF NOT EXISTS warnings(id INTEGER PRIMARY KEY,user_id INT REFERENCES users,by_id INT REFERENCES users,reason TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP)');
if(one('PRAGMA user_version').user_version<3){db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'manage_users' FROM roles WHERE name IN('Founder','Administrator');PRAGMA user_version=3`);}
if(process.argv[2]==='reset-2fa'){console.log(run('UPDATE users SET totp=NULL,totp_pending=NULL,totp_step=0 WHERE username=?',process.argv[3]||'').changes?'2FA removed':'No such user');process.exit();}
for(const c of ["users ADD avatar TEXT","users ADD cover TEXT","threads ADD tags TEXT DEFAULT ''"])try{db.exec('ALTER TABLE '+c)}catch(e){if(!/duplicate column/.test(e.message))throw e;}
db.exec('CREATE TABLE IF NOT EXISTS attachments(id INTEGER PRIMARY KEY,post_id INT REFERENCES posts ON DELETE CASCADE,file TEXT)');
for(const c of ["users ADD email TEXT","users ADD verified INT DEFAULT 0"])try{db.exec('ALTER TABLE '+c)}catch(e){if(!/duplicate column/.test(e.message))throw e;}
db.exec('CREATE TABLE IF NOT EXISTS email_tokens(hash TEXT PRIMARY KEY,user_id INT REFERENCES users ON DELETE CASCADE,kind TEXT,expires INT)');
db.exec(`CREATE TABLE IF NOT EXISTS pages(id INTEGER PRIMARY KEY,slug TEXT UNIQUE,title TEXT,body TEXT,description TEXT,published INT DEFAULT 0);
CREATE TABLE IF NOT EXISTS nav_items(id INTEGER PRIMARY KEY,label TEXT,url TEXT,position INT,parent_id INT REFERENCES nav_items ON DELETE CASCADE,visible TEXT DEFAULT '');`);
if(one('PRAGMA user_version').user_version<4){[['Forums','/'],['What’s new','/new'],['Members','/members'],['Staff team','/staff'],['Rules','/rules'],['Search','/search']].forEach(([l,u],i)=>run('INSERT INTO nav_items(label,url,position) VALUES(?,?,?)',l,u,i));
db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'pages' FROM roles WHERE name IN('Founder','Administrator');PRAGMA user_version=4`);}
if(one('PRAGMA user_version').user_version<5){db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'backups' FROM roles WHERE name='Founder';PRAGMA user_version=5`);}
for(const c of ['view_min','post_min','reply_min'])try{db.exec(`ALTER TABLE categories ADD ${c} INT DEFAULT 0`)}catch(e){if(!/duplicate column/.test(e.message))throw e;}
if(one('PRAGMA user_version').user_version<6){db.exec("UPDATE categories SET post_min=50 WHERE name='Server Announcements';PRAGMA user_version=6");}
if(one('PRAGMA user_version').user_version<7){db.exec(`INSERT OR IGNORE INTO role_permissions SELECT id,'custom_css' FROM roles WHERE name='Founder';PRAGMA user_version=7`);}
const notify=(to,from,thread,msg)=>{if(to!==from.id)run('INSERT INTO notifications(user_id,thread_id,message) VALUES(?,?,?)',to,thread,`${from.username} ${msg}`);};
const mentions=(body,from,thread)=>{for(const n of [...new Set(body.match(/@\w{3,20}/g))].slice(0,5)){const u=one('SELECT id FROM users WHERE username=?',n.slice(1));if(u)notify(u.id,from,thread,'mentioned you');}};
module.exports={db,q,one,run,notify,mentions,settings};
