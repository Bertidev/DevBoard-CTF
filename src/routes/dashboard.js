const express = require('express');
const { Project, Issue, AuditLog, User } = require('../models');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

async function loadSidebarProjects(userId) {
  return Project.findAll({ order: [['updatedAt', 'DESC']], limit: 10 });
}

router.get('/', requireAuth, async (req, res) => {
  const projects = await loadSidebarProjects(req.user.id);
  const myIssues = await Issue.findAll({
    where: { assigneeId: req.user.id },
    order: [['updatedAt', 'DESC']],
    limit: 8,
  });
  const recentIssues = await Issue.findAll({ order: [['updatedAt', 'DESC']], limit: 8 });
  const recentAudit = await AuditLog.findAll({ order: [['createdAt', 'DESC']], limit: 6 });

  const counts = {
    projects: await Project.count(),
    openIssues: await Issue.count({ where: { status: 'open' } }),
    inProgress: await Issue.count({ where: { status: 'in_progress' } }),
    closed: await Issue.count({ where: { status: 'closed' } }),
  };

  res.render('dashboard', {
    title: 'Dashboard',
    crumb: 'Dashboard',
    projects,
    myIssues,
    recentIssues,
    recentAudit,
    counts,
  });
});

module.exports = router;
