const express = require('express');
const { Issue, Project, User } = require('../models');
const { requireAuth } = require('../middleware/auth');

const pages = express.Router();
const api = express.Router();

api.get('/:id', requireAuth, async (req, res) => {
  const issue = await Issue.findByPk(req.params.id);
  if (!issue) return res.status(404).json({ error: 'not_found' });
  res.json({ issue });
});

module.exports = { pages, api };
