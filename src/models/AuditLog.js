const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const AuditLog = sequelize.define('AuditLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  actor: { type: DataTypes.STRING },
  category: { type: DataTypes.STRING },
  action: { type: DataTypes.STRING },
  target: { type: DataTypes.STRING },
  detail: { type: DataTypes.TEXT },
  ip: { type: DataTypes.STRING },
}, {
  tableName: 'AuditLogs',
  timestamps: true,
});

module.exports = AuditLog;
