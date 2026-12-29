const fs=require('node:fs'),path=require('node:path');
const {db,q,run,settings}=require('./db');
const dir=process.env.BACKUP_DIR||path.join(__dirname,'backups');
const list=()=>fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.db')).sort((a,b)=>fs.statSync(path.join(dir,b)).mtimeMs-fs.statSync(path.join(dir,a)).mtimeMs):[];
const file=name=>list().includes(name)?path.join(dir,name):null;
const create=kind=>{fs.mkdirSync(dir,{recursive:true,mode:0o700});const name=`${kind}-${new Date().toISOString().replace(/\D/g,'')}.db`;db.prepare('VACUUM INTO ?').run(path.join(dir,name));return name;};
// Copy a backup's rows into the live database, all or nothing
const restore=f=>{db.prepare('ATTACH DATABASE ? AS bk').run(f);
 try{db.exec('PRAGMA foreign_keys=OFF;BEGIN');
  const cols=(s,t)=>q(`PRAGMA ${s}.table_info(${t})`).map(c=>c.name);
  if(!cols('bk','users').length)throw new Error('Not a forum backup');
  for(const {name:t} of q("SELECT name FROM main.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")){
   db.exec(`DELETE FROM main.${t}`);const old=cols('bk',t),c=cols('main',t).filter(x=>old.includes(x)).join(',');
   if(c)db.exec(`INSERT INTO main.${t}(${c}) SELECT ${c} FROM bk.${t}`);}
  db.exec('DELETE FROM sessions;DELETE FROM email_tokens');
  if(q('PRAGMA main.foreign_key_check').length)throw new Error('Backup has broken links');
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
 finally{db.exec('PRAGMA foreign_keys=ON;DETACH DATABASE bk');}};
// Automatic backups: checked every 10 minutes, newest 14 kept
const tick=()=>{const hours=Number(settings().backup_hours);if(!hours)return;
 const autos=list().filter(f=>f.startsWith('auto-'));
 if(autos[0]&&Date.now()-fs.statSync(path.join(dir,autos[0])).mtimeMs<hours*36e5)return;
 create('auto');for(const f of list().filter(f=>f.startsWith('auto-')).slice(14))fs.unlinkSync(path.join(dir,f));};
setInterval(()=>{try{tick()}catch(e){console.error('Backup failed:',e.message)}},6e5).unref();
module.exports={list,file,create,restore,dir};
