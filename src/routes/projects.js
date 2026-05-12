const express = require('express');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const libxml = require('libxmljs2');
const { Op } = require('sequelize');

const { Project, Issue, User, Membership, AuditLog, sequelize } = require('../models');
const { requireAuth } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

const UPLOADS = path.join(__dirname, '..', '..', 'uploads');

// ----- pages -----------------------------------------------------------------

pages.get('/:id', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  const project = await Project.findByPk(req.params.id);
  if (!project) return res.status(404).render('error', { title: 'Not Found', message: 'No such project.' });
  const issues = await Issue.findAll({ where: { projectId: project.id }, order: [['updatedAt', 'DESC']] });
  const owner = await User.findByPk(project.ownerId);
  res.render('project', {
    title: project.name, crumb: 'Projects · ' + project.name,
    projects, project, issues, owner, tab: 'issues',
  });
});

pages.get('/:id/settings', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  const project = await Project.findByPk(req.params.id);
  if (!project) return res.status(404).render('error', { title: 'Not Found', message: 'No such project.' });
  const owner = await User.findByPk(project.ownerId);
  res.render('project-settings', {
    title: project.name + ' · Settings',
    crumb: 'Projects · ' + project.name + ' · Settings',
    projects, project, owner,
  });
});

pages.get('/:id/issues/:iid', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  const project = await Project.findByPk(req.params.id);
  if (!project) return res.status(404).render('error', { title: 'Not Found', message: 'No such project.' });
  const issue = await Issue.findByPk(req.params.iid);
  if (!issue || issue.projectId !== project.id) return res.status(404).render('error', { title: 'Not Found', message: 'No such issue.' });
  const assignee = issue.assigneeId ? await User.findByPk(issue.assigneeId) : null;
  const reporter = issue.reporterId ? await User.findByPk(issue.reporterId) : null;
  res.render('issue', {
    title: project.key + '-' + issue.id + ' · ' + issue.title,
    crumb: 'Projects · ' + project.name + ' · ' + project.key + '-' + issue.id,
    projects, project, issue, assignee, reporter,
  });
});

// ----- api -----------------------------------------------------------------

api.get('/', requireAuth, async (_req, res) => {
  const list = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  res.json({ projects: list });
});

// XML import — looks like a Jira/Trello importer.
api.post('/import', requireAuth, async (req, res) => {
  try {
    let xml = '';
    if (typeof req.body === 'string') xml = req.body;
    else if (req.body && typeof req.body.xml === 'string') xml = req.body.xml;
    if (!xml) return res.status(400).json({ error: 'xml_required' });

    const doc = libxml.parseXml(xml, { noent: true, dtdload: true, noblanks: true });
    const root = doc.root();
    if (!root) return res.status(400).json({ error: 'empty_doc' });

    const get = (name) => {
      const n = root.get(name);
      return n ? n.text() : null;
    };
    const name = get('name') || get('title') || 'Imported project';
    const description = get('description') || get('summary') || '';
    const key = (get('key') || ('IMP' + Date.now())).slice(0, 16).toUpperCase();

    const project = await Project.create({
      key, name, description,
      ownerId: req.user.id,
      visibility: 'internal',
    });

    const issueNodes = root.find('issue') || root.find('card') || [];
    const created = [];
    for (const it of issueNodes) {
      const t = (it.get('title') || it.get('name') || {}).text ? (it.get('title') || it.get('name')).text() : 'Untitled';
      const b = (it.get('body') || it.get('description') || {}).text ? (it.get('body') || it.get('description')).text() : '';
      const issue = await Issue.create({
        projectId: project.id,
        title: t,
        body: b,
        reporterId: req.user.id,
      });
      created.push(issue.id);
    }

    await AuditLog.create({
      actor: req.user.username, category: 'project',
      action: 'project.import', target: project.key,
      detail: 'XML import: ' + name + ' (' + created.length + ' issues)',
      ip: req.ip,
    });

    res.json({ ok: true, project: { id: project.id, key: project.key, name: project.name, description }, issues: created.length });
  } catch (e) {
    res.status(400).json({ error: 'parse_failed' });
  }
});

// Webhook test / network diagnostic
api.post('/:id/diagnostics/ping', requireAuth, async (req, res) => {
  const project = await Project.findByPk(req.params.id);
  if (!project) return res.status(404).json({ error: 'not_found' });
  const host = (req.body && req.body.host) ? String(req.body.host) : '';
  if (!host) return res.status(400).json({ error: 'host_required' });
  if (host.length > 253) return res.status(400).json({ error: 'host_too_long' });
  if (!/^[\w.\-]+$/m.test(host)) {
    return res.status(400).json({ error: 'invalid_host' });
  }

  exec('ping -c 1 -W 2 ' + host, { timeout: 6000 }, (err, stdout, stderr) => {
    res.json({
      ok: !err,
      host,
      output: (stdout || '') + (stderr || ''),
    });
  });
});

// Attachment download — file is checked for traversal but projectId is not.
api.get('/attachments', requireAuth, async (req, res) => {
  const projectId = String(req.query.projectId || '');
  const file = String(req.query.file || '');
  if (!projectId || !file) return res.status(400).json({ error: 'missing_params' });
  if (file.includes('..') || file.includes('\0')) {
    return res.status(400).json({ error: 'invalid_filename' });
  }
  const full = path.join(UPLOADS, projectId, file);
  fs.readFile(full, (err, buf) => {
    if (err) return res.status(404).json({ error: 'not_found' });
    res.type(path.extname(file) || 'application/octet-stream');
    res.send(buf);
  });
});

api.get('/:id/attachments/list', requireAuth, async (req, res) => {
  const project = await Project.findByPk(req.params.id);
  if (!project) return res.status(404).json({ error: 'not_found' });
  const dir = path.join(UPLOADS, String(project.id));
  fs.readdir(dir, (err, files) => {
    if (err) return res.json({ files: [] });
    res.json({ files: files.filter(f => !f.startsWith('.')) });
  });
});

// "Safe" basic search — false positive surface (FP-A).
api.get('/search', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ projects: [], issues: [] });
  const projects = await Project.findAll({
    where: { [Op.or]: [{ name: { [Op.like]: '%' + q + '%' } }, { description: { [Op.like]: '%' + q + '%' } }] },
    limit: 20,
  });
  const issues = await Issue.findAll({
    where: { [Op.or]: [{ title: { [Op.like]: '%' + q + '%' } }, { body: { [Op.like]: '%' + q + '%' } }] },
    limit: 20,
  });
  res.json({ projects, issues });
});

// Advanced project search — enterprise tier only.
api.get('/advanced-search', requireAuth, async (req, res) => {
  if (req.user.accountTier !== 'enterprise') {
    return res.status(402).json({ error: 'tier_required', tier: 'enterprise' });
  }
  const { owner, status, label } = req.query;
  const sortBy = String(req.query.sortBy || 'updatedAt');
  const order = String(req.query.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const replacements = {};
  const where = [];
  if (owner) { where.push('owner.username = $owner'); replacements.owner = String(owner); }
  if (status) { where.push('Project.status = $status'); replacements.status = String(status); }
  if (label) { where.push('Project.description LIKE $label'); replacements.label = '%' + String(label) + '%'; }

  const whereSql = where.length ? ('WHERE ' + where.join(' AND ')) : '';
  const sql = 'SELECT Project.id, Project.key, Project.name, Project.status, Project.visibility, '
            + 'owner.username AS ownerUsername '
            + 'FROM Projects AS Project '
            + 'LEFT JOIN Users AS owner ON owner.id = Project.ownerId '
            + whereSql + ' '
            + 'ORDER BY ' + sortBy + ' ' + order + ' '
            + 'LIMIT 50';

  try {
    const rows = await sequelize.query(sql, {
      bind: replacements,
      type: sequelize.QueryTypes.SELECT,
    });
    res.json({ projects: rows });
  } catch (_e) {
    res.status(500).json({ error: 'query_failed' });
  }
});

module.exports = { pages, api };
