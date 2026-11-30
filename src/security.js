import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
const secret = () => { const s = process.env.JWT_SECRET; if (!s || Buffer.byteLength(s, 'utf8') < 32) throw new Error('JWT_SECRET must contain at least 32 characters'); if (s === 'replace-this-with-at-least-32-random-characters' || /^(.)\1{31,}$/.test(s)) throw new Error('JWT_SECRET must be a unique, randomly generated secret; the example placeholder is not allowed'); return s; };
export const hashPassword = password => bcrypt.hash(password, 12);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);
export function assertSecurityConfig() { secret(); }
export function signToken(user) { return jwt.sign({ sub: user.id, role: user.role, email: user.email, ver: user.token_version ?? 0 }, secret(), { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '12h', issuer: 'almas-abi' }); }
export function verifyToken(token) { return jwt.verify(token, secret(), { algorithms: ['HS256'], issuer: 'almas-abi' }); }
export function bearer(req) { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : null; }
