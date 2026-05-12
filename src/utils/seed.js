const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { sequelize, User, Project, Issue, Membership, AuditLog } = require('../models');

const UPLOADS = path.join(__dirname, '..', '..', 'uploads');

async function seed() {
  await sequelize.sync({ force: true });

  const hash = (p) => bcrypt.hashSync(p, 8);

  const admin = await User.create({
    username: 'admin',
    passwordHash: hash('admin123'),
    password: 'admin123',
    email: 'admin@devboard.internal',
    fullName: 'Avery Chen',
    bio: 'Engineering lead. Coffee enjoyer.',
    role: 'admin',
    accountTier: 'enterprise',
    avatarColor: '#f59e0b',
    settings: { theme: 'dark', density: 'comfortable', notifyOnAssign: true },
  });
  const dev = await User.create({
    username: 'developer',
    passwordHash: hash('dev123'),
    password: 'dev123',
    email: 'dev@devboard.internal',
    fullName: 'Jamie Rivera',
    bio: 'Senior frontend engineer.',
    role: 'user',
    accountTier: 'free',
    avatarColor: '#22d3ee',
    settings: { theme: 'dark', density: 'compact', notifyOnAssign: true },
  });
  const alice = await User.create({
    username: 'alice',
    passwordHash: hash('alice123'),
    password: 'alice123',
    email: 'alice@devboard.internal',
    fullName: 'Alice Park',
    bio: 'Designer / PM.',
    role: 'user',
    accountTier: 'free',
    avatarColor: '#a78bfa',
    settings: { theme: 'dark', density: 'comfortable', notifyOnAssign: false },
  });

  const projects = [
    {
      key: 'PLAT',
      name: 'Platform Migration',
      description: 'Migrating monolith services onto the new orchestration tier.',
      ownerId: admin.id,
      color: '#22d3ee',
      visibility: 'internal',
      webhookUrl: 'https://hooks.devboard.internal/plat',
    },
    {
      key: 'MOB',
      name: 'Mobile App Redesign',
      description: 'Q2 redesign of the iOS/Android clients.',
      ownerId: dev.id,
      color: '#f472b6',
      visibility: 'internal',
      webhookUrl: 'https://hooks.devboard.internal/mob',
    },
    {
      key: 'SEC',
      name: 'Security Hardening Q2',
      description: 'Internal hardening sprint — RBAC, secrets, audit coverage.',
      ownerId: admin.id,
      color: '#f97316',
      visibility: 'private',
      webhookUrl: 'https://hooks.devboard.internal/sec',
    },
  ];
  const created = [];
  for (const p of projects) created.push(await Project.create(p));

  await Membership.bulkCreate([
    { userId: admin.id, projectId: created[0].id, role: 'owner' },
    { userId: dev.id, projectId: created[0].id, role: 'contributor' },
    { userId: alice.id, projectId: created[0].id, role: 'contributor' },
    { userId: dev.id, projectId: created[1].id, role: 'owner' },
    { userId: alice.id, projectId: created[1].id, role: 'contributor' },
    { userId: admin.id, projectId: created[2].id, role: 'owner' },
  ]);

  const issueSeed = [
    // Platform Migration
    { p: 0, title: 'Cut over auth-svc to new gateway', type: 'task', priority: 'high', status: 'in_progress', assignee: admin.id, reporter: admin.id, labels: 'infra,p1', body: 'Coordinate cutover window with SRE. Rollback plan in runbook.' },
    { p: 0, title: 'Remove deprecated v1 endpoints', type: 'task', priority: 'medium', status: 'open', assignee: dev.id, reporter: admin.id, labels: 'cleanup' },
    { p: 0, title: 'Investigate elevated 5xx on /billing', type: 'bug', priority: 'high', status: 'open', assignee: dev.id, reporter: alice.id, labels: 'bug,p1' },
    { p: 0, title: 'Add feature flag for canary tier', type: 'feature', priority: 'medium', status: 'open', assignee: alice.id, reporter: admin.id, labels: 'flags' },
    { p: 0, title: 'Document new orchestration topology', type: 'task', priority: 'low', status: 'closed', assignee: admin.id, reporter: admin.id, labels: 'docs' },
    { p: 0, title: 'Migrate Kafka consumers to new cluster', type: 'task', priority: 'high', status: 'in_progress', assignee: dev.id, reporter: admin.id, labels: 'kafka,infra' },
    // Mobile App Redesign
    { p: 1, title: 'Redesign onboarding flow', type: 'feature', priority: 'high', status: 'in_progress', assignee: alice.id, reporter: dev.id, labels: 'ux' },
    { p: 1, title: 'Fix crash on profile screen iOS 17', type: 'bug', priority: 'high', status: 'open', assignee: dev.id, reporter: alice.id, labels: 'ios,crash' },
    { p: 1, title: 'Dark mode contrast audit', type: 'task', priority: 'medium', status: 'open', assignee: alice.id, reporter: dev.id, labels: 'a11y' },
    { p: 1, title: 'Adopt new design tokens', type: 'task', priority: 'low', status: 'open', assignee: dev.id, reporter: alice.id, labels: 'tokens' },
    // Security Hardening
    { p: 2, title: 'Rotate signing keys and document procedure', type: 'task', priority: 'high', status: 'in_progress', assignee: admin.id, reporter: admin.id, labels: 'sec,p1' },
    { p: 2, title: 'Enable audit log retention for 90d', type: 'task', priority: 'medium', status: 'open', assignee: admin.id, reporter: admin.id, labels: 'audit' },
    { p: 2, title: 'Review legacy session cookie handling', type: 'bug', priority: 'medium', status: 'open', assignee: dev.id, reporter: admin.id, labels: 'sec' },
  ];

  for (const s of issueSeed) {
    await Issue.create({
      projectId: created[s.p].id,
      title: s.title,
      body: s.body || '',
      type: s.type,
      priority: s.priority,
      status: s.status,
      assigneeId: s.assignee,
      reporterId: s.reporter,
      labels: s.labels,
    });
  }

  const now = Date.now();
  const audits = [
    { actor: 'admin', category: 'auth', action: 'login.success', target: 'session', detail: 'Login via password' },
    { actor: 'developer', category: 'auth', action: 'login.success', target: 'session', detail: 'Login via password' },
    { actor: 'admin', category: 'project', action: 'project.create', target: 'PLAT', detail: 'Created project Platform Migration' },
    { actor: 'developer', category: 'project', action: 'project.create', target: 'MOB', detail: 'Created project Mobile App Redesign' },
    { actor: 'admin', category: 'project', action: 'project.create', target: 'SEC', detail: 'Created project Security Hardening Q2' },
    { actor: 'admin', category: 'issue', action: 'issue.create', target: 'PLAT-1', detail: 'Cut over auth-svc to new gateway' },
    { actor: 'developer', category: 'issue', action: 'issue.update', target: 'MOB-2', detail: 'status: open -> in_progress' },
    { actor: 'alice', category: 'issue', action: 'issue.comment', target: 'PLAT-3', detail: 'Repro on staging confirmed' },
    { actor: 'admin', category: 'settings', action: 'settings.update', target: 'workspace', detail: 'Webhook URL changed' },
    { actor: 'admin', category: 'admin', action: 'admin.user.invite', target: 'alice', detail: 'Invited as contributor' },
    { actor: 'developer', category: 'project', action: 'project.member.add', target: 'MOB', detail: 'Added alice as contributor' },
    { actor: 'admin', category: 'security', action: 'token.rotate', target: 'signing-key', detail: 'Rotated signing key (SEC-1)' },
    { actor: 'admin', category: 'auth', action: 'login.failure', target: 'session', detail: 'Bad password from 10.0.0.18' },
    { actor: 'alice', category: 'issue', action: 'issue.assign', target: 'MOB-1', detail: 'Assigned to self' },
    { actor: 'admin', category: 'admin', action: 'admin.audit.export', target: 'audit.csv', detail: 'Exported full audit log' },
  ];
  for (let i = 0; i < audits.length; i++) {
    await AuditLog.create({
      ...audits[i],
      ip: '10.0.0.' + (10 + i),
      createdAt: new Date(now - (audits.length - i) * 60_000 * 17),
      updatedAt: new Date(now - (audits.length - i) * 60_000 * 17),
    });
  }

  if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS, { recursive: true });
  for (const p of created) {
    const dir = path.join(UPLOADS, String(p.id));
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'README.txt'),
      `Attachments for ${p.name} (${p.key}).\nUploaded files appear here.\n`);
    fs.writeFileSync(path.join(dir, 'runbook.md'),
      `# ${p.name} runbook\n\n- Owner: ${p.ownerId}\n- Visibility: ${p.visibility}\n`);
  }
}

module.exports = seed;
