const authRoutes = require('./auth');
const sessionRoutes = require('./session');
const accountRoutes = require('./accounts');
const transactionRoutes = require('./transactions');
const customerRoutes = require('./customer');

module.exports = {
  authRoutes,
  sessionRoutes,
  accountRoutes,
  transactionRoutes,
  customerRoutes
};
