const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {one,run}=require('../db');
const {need}=require('../lib');
const dir=path.join(__dirname,'../uploads');
// Trust the file's first bytes, never its name
const type=b=>b.subarray(0,4).toString('hex')==='89504e47'?'png':b.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':b.toString('latin1',0,4)==='GIF8'?'gif':b.toString('latin1',8,12)==='WEBP'?'webp':null;
const save=f=>{const ext=f&&type(f.buffer);if(!ext)return null;fs.mkdirSync(dir,{recursive:true});const name=crypto.randomUUID()+'.'+ext;fs.writeFileSync(path.join(dir,name),f.buffer);return name;};
const bad=res=>res.status(400).send('Upload a PNG, JPG, GIF or WebP image.');
module.exports=app=>{
app.post('/settings/image',need('post'),(req,res)=>{const col=req.body.kind==='cover'?'cover':'avatar',name=save(req.file);if(!name)return bad(res);
 run(`UPDATE users SET ${col}=? WHERE id=?`,name,req.user.id);res.redirect('/u/'+req.user.id);});
app.post('/p/:id/image',need('post'),(req,res)=>{const p=one('SELECT p.*,t.locked FROM posts p JOIN threads t ON t.id=p.thread_id WHERE p.id=?',req.params.id);
 if(!p||p.user_id!==req.user.id||p.locked)return res.status(403).send('You can only attach images to your own posts.');
 if(one('SELECT COUNT(*) n FROM attachments WHERE post_id=?',p.id).n>=4)return res.status(400).send('A post can hold 4 images.');
 const name=save(req.file);if(!name)return bad(res);run('INSERT INTO attachments(post_id,file) VALUES(?,?)',p.id,name);res.redirect('/t/'+p.thread_id);});
};
module.exports.save=save;
