const app = require('./app');
const config = require('./config/env');
const connectDB = require('./config/db');
const { seedDefaultAdmin } = require('./modules/auth/auth.service');
const { seedDefaultDepartments } = require('./modules/departments/department.service');

const startServer = async () => {
  // Connect to Database
  await connectDB();

  // Seed default admin account & department email directory
  await seedDefaultAdmin();
  await seedDefaultDepartments();

  // Start HTTP Listener
  const server = app.listen(config.port, () => {
    console.log(`🚀 JanShayak AI Server running in ${config.env} mode on http://localhost:${config.port}`);
    console.log(`🔗 Health Check: http://localhost:${config.port}/api/v1/health`);
  });

  // Graceful shutdown handling
  const shutdown = () => {
    console.log('🛑 Shutting down server gracefully...');
    server.close(() => {
      console.log('💤 Server process closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer();
