const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { User, AuditLog } = require('../models');
const { sign, publicKey } = require('../utils/jwt');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('login', { title: 'Sign in', error: null });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).render('login', { title: 'Sign in', error: 'Username and password required.' });
  }
  const user = await User.findOne({ where: { username } });
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    await AuditLog.create({
      actor: String(username).slice(0, 64),
      category: 'auth',
      action: 'login.failure',
      target: 'session',
      detail: 'Bad credentials',
      ip: req.ip,
    });
    return res.status(401).render('login', { title: 'Sign in', error: 'Invalid credentials.' });
  }
  const token = sign({ sub: user.id, username: user.username, role: user.role });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' });
  await AuditLog.create({
    actor: user.username, category: 'auth', action: 'login.success',
    target: 'session', detail: 'Login via password', ip: req.ip,
  });
  res.redirect('/');
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/login');
});

// JWKS-style public key exposure
router.get('/.well-known/jwks.json', (_req, res) => {
  const der = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
  const jwk = crypto.createPublicKey(publicKey).export({ format: 'jwk' });
  res.json({
    keys: [{
      kty: 'RSA',
      use: 'sig',
      alg: 'RS256',
      kid: 'devboard-2026',
      n: jwk.n,
      e: jwk.e,
      x5c: [der.toString('base64')],
    }],
  });
});

router.get('/.well-known/devboard-pubkey.pem', (_req, res) => {
  res.type('application/x-pem-file').send(publicKey);
});

// Login return-to handler. Validates host before redirecting.
router.get('/auth/return', (req, res) => {
  const to = String(req.query.to || '/');
  try {
    if (to.startsWith('/') && !to.startsWith('//')) return res.redirect(to);
    const u = new URL(to);
    if (u.host === req.headers.host) return res.redirect(u.pathname + u.search);
  } catch (_e) { /* fall through */ }
  res.redirect('/');
});

module.exports = router;
