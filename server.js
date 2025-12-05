require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { testConnection } = require('./config/database');
const {
  authRoutes,
  sessionRoutes,
  accountRoutes,
  transactionRoutes,
  customerRoutes
} = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: '*', // Allow all origins for development
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging (development only)
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} | ${req.method} ${req.path}`);
    next();
  });
}

// Health check
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'CIMB Niaga API Server',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.json({
    success: true,
    status: 'healthy',
    database: dbConnected ? 'connected' : 'disconnected',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// API Info endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'CIMB Niaga API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      session: '/api/session',
      accounts: '/api/accounts',
      transactions: '/api/transactions',
      customer: '/api/customer'
    },
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/session', sessionRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/customer', customerRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server',
    ...(process.env.NODE_ENV === 'development' && { error: err.message })
  });
});

// Start server
const startServer = async () => {
  console.log('\n🏦 CIMB Niaga Backend Server\n');
  
  // Test database connection
  const dbConnected = await testConnection();
  
  if (!dbConnected) {
    console.log('\n⚠️  Warning: Database not connected. Run "npm run db:setup" first.\n');
  }

  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📚 API Base URL: http://localhost:${PORT}/api\n`);
    console.log('Available endpoints:');
    console.log('  POST /api/auth/send-otp      - Send OTP for registration');
    console.log('  POST /api/auth/verify-otp    - Verify OTP');
    console.log('  POST /api/auth/register      - Complete registration');
    console.log('  POST /api/session/login      - Login');
    console.log('  POST /api/session/logout     - Logout');
    console.log('  GET  /api/accounts           - Get all accounts');
    console.log('  POST /api/transactions/transfer - Make transfer');
    console.log('  POST /api/transactions/topup    - Top up balance');
    console.log('  GET  /api/customer/profile   - Get profile');
    console.log('  GET  /api/customer/notifications - Get notifications\n');
  });
};

startServer();
