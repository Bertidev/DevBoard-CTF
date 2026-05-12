const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Membership = sequelize.define('Membership', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  projectId: { type: DataTypes.INTEGER, allowNull: false },
  role: { type: DataTypes.STRING, defaultValue: 'contributor' },
}, {
  tableName: 'Memberships',
  timestamps: true,
});

module.exports = Membership;
