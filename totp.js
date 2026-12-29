// RFC 6238 time-based codes (SHA-1, 30 s, 6 digits)
const crypto=require('node:crypto');
const {run}=require('./db');
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const secret=()=>Array.from({length:32},()=>A[crypto.randomInt(32)]).join('');
const decode=s=>{const bits=[...s].map(c=>A.indexOf(c).toString(2).padStart(5,'0')).join('');return Buffer.from((bits.match(/.{8}/g)||[]).map(b=>parseInt(b,2)));};
const code=(s,step)=>{const b=Buffer.alloc(8);b.writeBigUInt64BE(BigInt(step));const m=crypto.createHmac('sha1',decode(s)).update(b).digest();return String((m.readUInt32BE(m[19]&15)&0x7fffffff)%1e6).padStart(6,'0');};
const match=(s,c,after=0)=>{const now=Math.floor(Date.now()/30000);return [now-1,now,now+1].find(t=>t>after&&code(s,t)===String(c||'').trim());};
// Accept each code once
const use=(u,c)=>{const t=match(u.totp,c,u.totp_step);if(t)run('UPDATE users SET totp_step=? WHERE id=?',t,u.id);return !!t;};
module.exports={secret,code,match,use};
