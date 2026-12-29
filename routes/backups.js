const fs=require('node:fs'),path=require('node:path');
const {run,settings}=require('../db');
const {h,form,page,need,log}=require('../lib');
const backup=require('../backup');
const guard=[need('admin'),need('backups')];
module.exports=app=>{
app.get('/admin/backups',...guard,(req,res)=>{const hours=settings().backup_hours||'0';
 page(req,res,'Backups',`<p><a href="/admin">Back to dashboard</a></p><h1>Backups</h1><p>Database only. Copy the uploads folder separately. Keep downloads private: they hold member data.</p>${form(req,'/admin/backups','<button>Back up now</button>')}${form(req,'/admin/backups/schedule',`Automatic backup <select name="hours">${[['0','off'],['6','every 6 hours'],['24','daily'],['168','weekly']].map(([v,l])=>`<option value="${v}"${v===hours?' selected':''}>${l}</option>`).join('')}</select> <button>Save schedule</button>`)}${backup.list().map(f=>`<div class="post"><a href="/admin/backups/${f}">${h(f)}</a> (${Math.ceil(fs.statSync(path.join(backup.dir,f)).size/1024)} KB)${form(req,'/admin/backups/'+f,'<input name="confirm" placeholder="Type RESTORE"> <button name="do" value="restore" data-confirm="Replace all current data with this backup?">Restore</button> <button name="do" value="delete" data-confirm="Delete this backup?">Delete</button>')}</div>`).join('')||'<p>No backups yet.</p>'}`);});
app.post('/admin/backups',...guard,(req,res)=>{log(req,'created backup '+backup.create('manual'));res.redirect('/admin/backups');});
app.post('/admin/backups/schedule',...guard,(req,res)=>{if(!['0','6','24','168'].includes(req.body.hours))return res.sendStatus(400);
 run("INSERT OR REPLACE INTO settings VALUES('backup_hours',?)",req.body.hours);log(req,'changed backup schedule');res.redirect('/admin/backups');});
app.get('/admin/backups/:name',...guard,(req,res)=>{const f=backup.file(req.params.name);if(!f)return res.sendStatus(404);log(req,'downloaded a backup');res.download(f);});
app.post('/admin/backups/:name',...guard,(req,res)=>{const f=backup.file(req.params.name);if(!f)return res.sendStatus(404);
 if(req.body.do==='delete'){fs.unlinkSync(f);log(req,'deleted backup '+req.params.name);return res.redirect('/admin/backups');}
 if(req.body.do!=='restore'||req.body.confirm!=='RESTORE')return res.status(400).send('Type RESTORE to confirm.');
 const safety=backup.create('before-restore');
 try{backup.restore(f);}catch(e){console.error(e);return res.status(400).send('Restore failed. Nothing was changed.');}
 console.log(`Restored ${req.params.name}. Previous data saved as ${safety}.`);res.redirect('/login');});
};
