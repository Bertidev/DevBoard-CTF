const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Project = sequelize.define('Project', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  key: { type: DataTypes.STRING, unique: true, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  status: { type: DataTypes.STRING, defaultValue: 'active' },
  visibility: { type: DataTypes.STRING, defaultValue: 'internal' },
  ownerId: { type: DataTypes.INTEGER, allowNull: false },
  webhookUrl: { type: DataTypes.STRING },
  color: { type: DataTypes.STRING, defaultValue: '#22d3ee' },
}, {
  tableName: 'Projects',
  timestamps: true,
});

module.exports = Project;
