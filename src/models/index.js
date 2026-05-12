const sequelize = require('../config/db');
const User = require('./User');
const Project = require('./Project');
const Issue = require('./Issue');
const Membership = require('./Membership');
const AuditLog = require('./AuditLog');

Project.belongsTo(User, { as: 'owner', foreignKey: 'ownerId' });
Issue.belongsTo(Project, { foreignKey: 'projectId' });
Issue.belongsTo(User, { as: 'assignee', foreignKey: 'assigneeId' });
Issue.belongsTo(User, { as: 'reporter', foreignKey: 'reporterId' });
Membership.belongsTo(User, { foreignKey: 'userId' });
Membership.belongsTo(Project, { foreignKey: 'projectId' });
Project.hasMany(Issue, { foreignKey: 'projectId' });
Project.hasMany(Membership, { foreignKey: 'projectId' });

module.exports = { sequelize, User, Project, Issue, Membership, AuditLog };
