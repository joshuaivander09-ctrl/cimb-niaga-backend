const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token tidak ditemukan. Silakan login terlebih dahulu'
      });
    }

    const token = authHeader.split(' ')[1];

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if session is active
    const [sessions] = await pool.query(
      `SELECT * FROM sessions 
       WHERE customer_id = ? AND token = ? AND is_active = TRUE AND expires_at > NOW()`,
      [decoded.customerId, token]
    );

    if (sessions.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali'
      });
    }

    // Get customer data
    const [customers] = await pool.query(
      'SELECT * FROM customers WHERE id = ?',
      [decoded.customerId]
    );

    if (customers.length === 0 || customers[0].status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Akun tidak ditemukan atau tidak aktif'
      });
    }

    // Attach customer to request
    req.customer = customers[0];
    req.token = token;
    req.sessionId = sessions[0].id;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token sudah kadaluarsa. Silakan login kembali'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token tidak valid'
      });
    }

    console.error('Auth middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada autentikasi'
    });
  }
};

// Optional auth - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [customers] = await pool.query(
      'SELECT * FROM customers WHERE id = ?',
      [decoded.customerId]
    );

    if (customers.length > 0) {
      req.customer = customers[0];
      req.token = token;
    }

    next();
  } catch (error) {
    // Ignore errors, just continue without auth
    next();
  }
};

module.exports = { authMiddleware, optionalAuth };
