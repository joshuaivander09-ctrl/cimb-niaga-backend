const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { Customer, OTP } = require('../models');
const { authMiddleware } = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

// Login with phone + PIN
router.post('/login', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit angka'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { phone, pin } = req.body;

    // Find customer
    const customer = await Customer.findByPhone(phone);
    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Nomor HP atau PIN salah'
      });
    }

    // Check if account is active
    if (customer.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Akun Anda tidak aktif. Silakan hubungi customer service'
      });
    }

    // Verify PIN
    const pinValid = await Customer.verifyPin(customer.id, pin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'Nomor HP atau PIN salah'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { customerId: customer.id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Create session
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO sessions (customer_id, token, device_info, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)`,
      [customer.id, token, req.headers['user-agent'] || null, req.ip, expiresAt]
    );

    res.json({
      success: true,
      message: 'Login berhasil',
      data: {
        customer: {
          id: customer.id,
          customerId: customer.customer_id,
          fullName: customer.full_name,
          email: customer.email,
          phone: customer.phone
        },
        token
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan login'
    });
  }
});

// Logout
router.post('/logout', authMiddleware, async (req, res) => {
  try {
    // Invalidate session
    await pool.query(
      'UPDATE sessions SET is_active = FALSE WHERE id = ?',
      [req.sessionId]
    );

    res.json({
      success: true,
      message: 'Logout berhasil'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan logout'
    });
  }
});

// Logout all devices
router.post('/logout-all', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'UPDATE sessions SET is_active = FALSE WHERE customer_id = ?',
      [req.customer.id]
    );

    res.json({
      success: true,
      message: 'Logout dari semua perangkat berhasil'
    });
  } catch (error) {
    console.error('Logout all error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan logout'
    });
  }
});

// Request PIN reset OTP
router.post('/forgot-pin', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { phone } = req.body;

    // Find customer
    const customer = await Customer.findByPhone(phone);
    if (!customer) {
      // Don't reveal if phone exists or not
      return res.json({
        success: true,
        message: 'Jika nomor HP terdaftar, OTP akan dikirim'
      });
    }

    // Generate OTP
    const otp = await OTP.create(phone, 'reset_pin');
    console.log(`📱 Reset PIN OTP for ${phone}: ${otp.otpCode}`);

    res.json({
      success: true,
      message: 'OTP berhasil dikirim ke nomor HP Anda',
      data: {
        expiresAt: otp.expiresAt,
        ...(process.env.NODE_ENV === 'development' && { otp: otp.otpCode })
      }
    });
  } catch (error) {
    console.error('Forgot PIN error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengirim OTP'
    });
  }
});

// Reset PIN with OTP
router.post('/reset-pin', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP harus 6 digit'),
  body('newPin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN baru harus 6 digit angka'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { phone, otp, newPin } = req.body;

    // Verify OTP
    const otpResult = await OTP.verify(phone, otp, 'reset_pin');
    if (!otpResult.success) {
      return res.status(400).json({
        success: false,
        message: otpResult.message
      });
    }

    // Find customer
    const customer = await Customer.findByPhone(phone);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Akun tidak ditemukan'
      });
    }

    // Update PIN
    await Customer.updatePin(customer.id, newPin);

    // Invalidate all sessions
    await pool.query(
      'UPDATE sessions SET is_active = FALSE WHERE customer_id = ?',
      [customer.id]
    );

    res.json({
      success: true,
      message: 'PIN berhasil diubah. Silakan login kembali'
    });
  } catch (error) {
    console.error('Reset PIN error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengubah PIN'
    });
  }
});

// Change PIN (when logged in)
router.post('/change-pin', authMiddleware, [
  body('currentPin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN saat ini harus 6 digit angka'),
  body('newPin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN baru harus 6 digit angka'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { currentPin, newPin } = req.body;

    // Verify current PIN
    const pinValid = await Customer.verifyPin(req.customer.id, currentPin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'PIN saat ini salah'
      });
    }

    // Update PIN
    await Customer.updatePin(req.customer.id, newPin);

    res.json({
      success: true,
      message: 'PIN berhasil diubah'
    });
  } catch (error) {
    console.error('Change PIN error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengubah PIN'
    });
  }
});

// Verify PIN (for transactions)
router.post('/verify-pin', authMiddleware, [
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit angka'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { pin } = req.body;

    const pinValid = await Customer.verifyPin(req.customer.id, pin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'PIN salah'
      });
    }

    res.json({
      success: true,
      message: 'PIN valid'
    });
  } catch (error) {
    console.error('Verify PIN error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memverifikasi PIN'
    });
  }
});

// Get current session info
router.get('/session', authMiddleware, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        customer: {
          id: req.customer.id,
          customerId: req.customer.customer_id,
          fullName: req.customer.full_name,
          email: req.customer.email,
          phone: req.customer.phone
        }
      }
    });
  } catch (error) {
    console.error('Session error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan informasi sesi'
    });
  }
});

module.exports = router;
