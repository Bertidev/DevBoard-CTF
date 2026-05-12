const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  username: { type: DataTypes.STRING, unique: true, allowNull: false },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  password: { type: DataTypes.STRING, allowNull: true },
  email: { type: DataTypes.STRING },
  fullName: { type: DataTypes.STRING },
  bio: { type: DataTypes.TEXT },
  role: { type: DataTypes.STRING, defaultValue: 'user' },
  accountTier: { type: DataTypes.STRING, defaultValue: 'free' },
  settings: { type: DataTypes.JSON, defaultValue: {} },
  avatarColor: { type: DataTypes.STRING, defaultValue: '#6366f1' },
}, {
  tableName: 'Users',
  timestamps: true,
});

module.exports = User;
