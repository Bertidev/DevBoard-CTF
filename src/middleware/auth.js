const { verify } = require('../utils/jwt');
const { User, sequelize } = require('../models');

function readToken(req) {
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7);
  if (req.cookies && req.cookies.token) return req.cookies.token;
  return null;
}

async function loadUserFallback(sub) {
  const rows = await sequelize.query(
    'SELECT id, username, fullName, email, bio, role, accountTier, settings, avatarColor FROM Users WHERE id = ? LIMIT 1',
    { replacements: [sub], type: sequelize.QueryTypes.SELECT }
  );
  if (!rows || !rows[0]) return null;
  const u = rows[0];
  if (typeof u.settings === 'string') {
    try { u.settings = JSON.parse(u.settings); } catch (_e) { u.settings = {}; }
  }
  u.fullName = u.fullName || u.username;
  return u;
}

async function loadUser(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const claims = verify(token);
    let user = null;
    try {
      user = await User.findByPk(claims.sub);
    } catch (_e) {
      user = await loadUserFallback(claims.sub);
    }
    if (user) {
      req.user = user;
      req.claims = claims;
    }
  } catch (_e) {
    // invalid token — treat as anonymous
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.accepts('html')) return res.redirect('/login');
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'forbidden' });
  }
  next();
}

module.exports = { loadUser, requireAuth, requireAdmin };
