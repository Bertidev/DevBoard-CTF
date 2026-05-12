const express = require('express');
const { Project, User, sequelize } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { deepMerge } = require('../utils/merge');

const pages = express.Router();
const api = express.Router();

pages.get('/', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  res.render('settings', {
    title: 'Settings', crumb: 'Settings',
    projects, me: req.user,
  });
});

api.get('/me', requireAuth, async (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      fullName: req.user.fullName,
      email: req.user.email,
      bio: req.user.bio,
      role: req.user.role,
      accountTier: req.user.accountTier,
      settings: req.user.settings,
      avatarColor: req.user.avatarColor,
    },
  });
});

api.post('/settings', requireAuth, async (req, res) => {
  const incoming = req.body || {};
  const current = req.user.settings || {};
  deepMerge(current, incoming);
  try {
    await sequelize.query(
      'UPDATE Users SET settings = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      { replacements: [JSON.stringify(current), req.user.id] }
    );
  } catch (_e) { /* swallow */ }
  req.user.settings = current;
  res.json({ ok: true, settings: current });
});

const PROFILE_COLUMNS = ['fullName', 'bio', 'email', 'avatarColor', 'role', 'accountTier'];

api.patch('/profile', requireAuth, async (req, res) => {
  const body = req.body || {};
  const update = {};
  if (body.profile && typeof body.profile === 'object') {
    Object.assign(update, body.profile);
  }
  if (body.preferences && typeof body.preferences === 'object') {
    const cur = req.user.settings || {};
    deepMerge(cur, body.preferences);
    update.settings = cur;
  }
  delete update.id;
  delete update.username;
  delete update.passwordHash;
  delete update.password;

  const sets = [];
  const reps = [];
  for (const k of Object.keys(update)) {
    if (k === 'settings') {
      sets.push('settings = ?');
      reps.push(JSON.stringify(update.settings));
    } else if (PROFILE_COLUMNS.includes(k)) {
      sets.push('`' + k + '` = ?');
      reps.push(String(update[k]));
    }
  }
  if (sets.length === 0) return res.json({ ok: true, user: req.user });
  reps.push(req.user.id);
  try {
    await sequelize.query(
      'UPDATE Users SET ' + sets.join(', ') + ', updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      { replacements: reps }
    );
  } catch (e) {
    return res.status(500).json({ error: 'update_failed' });
  }
  const rows = await sequelize.query(
    'SELECT id, username, fullName, email, bio, role, accountTier, avatarColor FROM Users WHERE id = ? LIMIT 1',
    { replacements: [req.user.id], type: sequelize.QueryTypes.SELECT }
  );
  res.json({ ok: true, user: rows[0] });
});

module.exports = { pages, api };
