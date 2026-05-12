const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const ejs = require('ejs');

const seed = require('./utils/seed');
const { loadUser } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const projectRoutes = require('./routes/projects');
const issueRoutes = require('./routes/issues');
const searchRoutes = require('./routes/search');
const reportRoutes = require('./routes/reports');
const userRoutes = require('./routes/user');
const workspaceRoutes = require('./routes/workspace');
const adminRoutes = require('./routes/admin');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '8mb' }));
app.use(express.text({ type: ['application/xml', 'text/xml'], limit: '4mb' }));
app.use(cookieParser());
app.use('/static', express.static(path.join(__dirname, '..', 'public')));

app.use(loadUser);

app.use((req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.path = req.path;
  next();
});

app.use('/', authRoutes);
app.use('/', dashboardRoutes);
app.use('/projects', projectRoutes.pages);
app.use('/api/projects', projectRoutes.api);
app.use('/issues', issueRoutes.pages);
app.use('/api/issues', issueRoutes.api);
app.use('/search', searchRoutes.pages);
app.use('/api/search', searchRoutes.api);
app.use('/reports', reportRoutes.pages);
app.use('/api/reports', reportRoutes.api);
app.use('/settings', userRoutes.pages);
app.use('/api/user', userRoutes.api);
app.use('/workspace', workspaceRoutes.pages);
app.use('/api/workspace', workspaceRoutes.api);
app.use('/admin', adminRoutes.pages);
app.use('/api/admin', adminRoutes.api);

app.use((req, res) => {
  if (req.accepts('html')) {
    return res.status(404).render('error', { title: 'Not Found', message: 'That page could not be found.' });
  }
  res.status(404).json({ error: 'not_found' });
});

// Generic error handler — never leaks stack traces or SQL errors.
app.use((err, req, res, _next) => {
  if (req.accepts('html')) {
    return res.status(500).render('error', { title: 'Server Error', message: 'Something went wrong handling that request.' });
  }
  res.status(500).json({ error: 'server_error' });
});

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await seed();
    app.listen(PORT, () => {
      console.log(`[devboard-lab] listening on :${PORT}`);
      console.log('  default users:  admin/admin123   developer/dev123   alice/alice123');
    });
  } catch (e) {
    console.error('startup failed:', e);
    process.exit(1);
  }
})();
