const express = require('express');
const path = require('path');
const fs = require('fs');
const ejs = require('ejs');
const { Project, Issue } = require('../models');
const { requireAuth } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

const TEMPLATE_DIR = path.join(__dirname, '..', 'report-templates');
const ALLOWED_TEMPLATES = ['weekly', 'monthly', 'quarterly'];

pages.get('/', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  res.render('reports', { title: 'Reports', crumb: 'Reports', projects });
});

api.post('/preview', requireAuth, async (req, res) => {
  const tpl = (req.body && req.body.template) ? String(req.body.template) : '';
  const projectId = req.body && req.body.projectId;
  if (!tpl) return res.status(400).json({ error: 'template_required' });

  const project = projectId ? await Project.findByPk(projectId) : null;
  const issues = project ? await Issue.findAll({ where: { projectId: project.id } }) : [];

  try {
    const rendered = ejs.render(tpl, {
      user: { username: req.user.username, fullName: req.user.fullName },
      project,
      issues,
      now: new Date().toISOString(),
    });
    res.json({ ok: true, rendered });
  } catch (e) {
    res.status(400).json({ error: 'render_failed', message: e.message });
  }
});

// "Built-in" templates by name — safe whitelist (FP-B).
api.get('/template', requireAuth, async (req, res) => {
  const name = String(req.query.name || '').toLowerCase();
  if (!ALLOWED_TEMPLATES.includes(name)) {
    return res.status(404).json({ error: 'not_found' });
  }
  const full = path.join(TEMPLATE_DIR, name + '.txt');
  fs.readFile(full, 'utf8', (err, data) => {
    if (err) return res.status(404).json({ error: 'not_found' });
    res.type('text/plain').send(data);
  });
});

module.exports = { pages, api };
