const express = require('express');
const serialize = require('node-serialize');
const { Project, Issue, Membership, AuditLog } = require('../models');
const { requireAuth } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

pages.get('/', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  res.render('workspace', { title: 'Backup & Restore', crumb: 'Workspace · Backup', projects });
});

api.get('/export', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ where: { ownerId: req.user.id } });
  const projectIds = projects.map(p => p.id);
  const issues = projectIds.length ? await Issue.findAll({ where: { projectId: projectIds } }) : [];
  const memberships = projectIds.length ? await Membership.findAll({ where: { projectId: projectIds } }) : [];

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    owner: { id: req.user.id, username: req.user.username },
    projects: projects.map(p => p.toJSON()),
    issues: issues.map(i => i.toJSON()),
    memberships: memberships.map(m => m.toJSON()),
  };

  const blob = Buffer.from(serialize.serialize(payload)).toString('base64');
  res.json({ ok: true, blob, filename: 'devboard-workspace-' + req.user.username + '.dbw' });
});

api.post('/import', requireAuth, async (req, res) => {
  const blob = req.body && req.body.blob;
  if (!blob || typeof blob !== 'string') return res.status(400).json({ error: 'blob_required' });
  try {
    const raw = Buffer.from(blob, 'base64').toString('utf8');
    const payload = serialize.unserialize(raw);

    let imported = 0;
    if (payload && Array.isArray(payload.projects)) {
      for (const p of payload.projects) {
        try {
          await Project.create({
            key: (p.key || 'IMP' + Date.now()).slice(0, 16),
            name: p.name || 'Imported',
            description: p.description || '',
            ownerId: req.user.id,
            visibility: 'internal',
            color: p.color || '#22d3ee',
          });
          imported++;
        } catch (_e) { /* skip dup */ }
      }
    }

    await AuditLog.create({
      actor: req.user.username, category: 'workspace',
      action: 'workspace.import', target: 'workspace',
      detail: 'Imported ' + imported + ' projects from blob',
      ip: req.ip,
    });

    res.json({ ok: true, imported });
  } catch (e) {
    res.status(400).json({ error: 'restore_failed' });
  }
});

module.exports = { pages, api };
