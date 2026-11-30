import { query, closePool } from './db.js';
import { hashPassword } from './security.js';
const email=process.env.BOOTSTRAP_ADMIN_EMAIL;
const password=process.env.BOOTSTRAP_ADMIN_PASSWORD;
const name=process.env.BOOTSTRAP_ADMIN_NAME||'مدیر سامانه';
if(!email||!/^\S+@\S+\.\S+$/.test(email)||!password||password.length<14||Buffer.byteLength(password,'utf8')>72||!name.trim()||name.length>120) { await closePool(); throw new Error('Set a valid BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME (1-120 characters), and BOOTSTRAP_ADMIN_PASSWORD (14-72 UTF-8 bytes)'); }
const exists=await query('SELECT id,role FROM users WHERE email=$1',[email.toLowerCase()]);
if(exists.rowCount){console.log(`Account already exists with role ${exists.rows[0].role}; no changes made.`);await closePool();process.exit(0)}
const hash=await hashPassword(password);
const result=await query("INSERT INTO users(email,password_hash,full_name,role) VALUES($1,$2,$3,'admin') RETURNING id,email,role",[email.toLowerCase(),hash,name]);
console.log(`Bootstrap administrator created: ${result.rows[0].email} (${result.rows[0].id}). Remove bootstrap credentials from the environment now.`);
await closePool();
