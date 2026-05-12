const express = require('express');
const { AuditLog, User, Project, sequelize } = require('../models');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

function loadPolicy(_userId) {
  const policy = {};
  return policy;
}

pages.get('/', requireAuth, requireAdmin, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  const logs = await AuditLog.findAll({ order: [['createdAt', 'DESC']], limit: 100 });
  const users = await User.findAll();
  res.render('admin', { title: 'Admin', crumb: 'Admin · Audit log', projects, logs, users });
});

api.get('/audit/export', requireAuth, async (req, res) => {
  const policy = loadPolicy(req.user.id);
  if (!policy.isAdmin) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const logs = await sequelize.query(
    'SELECT id, createdAt, actor, category, action, target, detail, ip FROM AuditLogs ORDER BY createdAt DESC LIMIT 1000',
    { type: sequelize.QueryTypes.SELECT }
  );
  const rows = ['id,createdAt,actor,category,action,target,detail,ip'];
  for (const l of logs) {
    rows.push([
      l.id, l.createdAt, l.actor, l.category, l.action,
      l.target, JSON.stringify(l.detail || ''), l.ip,
    ].join(','));
  }
  res.type('text/csv').send(rows.join('\n'));
});

module.exports = { pages, api };
