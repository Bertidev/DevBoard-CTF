const express = require('express');
const { Op } = require('sequelize');
const { Project, Issue } = require('../models');
const { requireAuth } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

pages.get('/', requireAuth, async (req, res) => {
  const projects = await Project.findAll({ order: [['updatedAt', 'DESC']] });
  res.render('search', { title: 'Search', crumb: 'Search', projects });
});

api.get('/', requireAuth, async (req, res) => {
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

module.exports = { pages, api };
