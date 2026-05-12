const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Issue = sequelize.define('Issue', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  projectId: { type: DataTypes.INTEGER, allowNull: false },
  title: { type: DataTypes.STRING, allowNull: false },
  body: { type: DataTypes.TEXT },
  type: { type: DataTypes.STRING, defaultValue: 'task' },
  priority: { type: DataTypes.STRING, defaultValue: 'medium' },
  status: { type: DataTypes.STRING, defaultValue: 'open' },
  assigneeId: { type: DataTypes.INTEGER },
  reporterId: { type: DataTypes.INTEGER },
  labels: { type: DataTypes.STRING, defaultValue: '' },
}, {
  tableName: 'Issues',
  timestamps: true,
});

module.exports = Issue;
