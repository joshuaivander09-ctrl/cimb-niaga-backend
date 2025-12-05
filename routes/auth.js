const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const { Customer, Account, OTP } = require('../models');
const { pool } = require('../config/database');
const emailService = require('../services/emailService');

const router = express.Router();

// Validation rules for registration
const registrationValidation = [
  body('email').isEmail().withMessage('Email tidak valid'),
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('fullName').notEmpty().trim().withMessage('Nama lengkap harus diisi'),
  body('nik').isLength({ min: 16, max: 16 }).withMessage('NIK harus 16 digit'),
  body('birthDate').isDate().withMessage('Tanggal lahir tidak valid'),
  body('birthPlace').notEmpty().withMessage('Tempat lahir harus diisi'),
  body('gender').isIn(['male', 'female']).withMessage('Jenis kelamin tidak valid'),
  body('motherMaidenName').notEmpty().withMessage('Nama gadis ibu harus diisi'),
  body('address').notEmpty().withMessage('Alamat harus diisi'),
  body('province').notEmpty().withMessage('Provinsi harus diisi'),
  body('city').notEmpty().withMessage('Kota harus diisi'),
  body('district').notEmpty().withMessage('Kecamatan harus diisi'),
  body('village').notEmpty().withMessage('Kelurahan harus diisi'),
  body('postalCode').notEmpty().withMessage('Kode pos harus diisi'),
  body('accountType').isIn(['xtra', 'tabunganku', 'junior', 'deposito']).withMessage('Tipe akun tidak valid'),
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit angka'),
];

// Step 1: Send OTP for registration (Email only)
router.post('/send-otp', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('email').isEmail().withMessage('Email tidak valid'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array()
      });
    }

    const { phone, email } = req.body;

    // Check if phone already registered
    const phoneExists = await Customer.phoneExists(phone);
    if (phoneExists) {
      return res.status(400).json({
        success: false,
        message: 'Nomor HP sudah terdaftar'
      });
    }

    // Generate OTP
    const otp = await OTP.create(phone, 'registration');

    // Send OTP via Email
    try {
      const sendResult = await emailService.sendOTP(email, otp.otpCode);
      console.log(`📧 OTP for ${email}: ${otp.otpCode} (Mode: ${sendResult.mode})`);
      
      res.json({
        success: true,
        message: sendResult.mode === 'production' 
          ? `Kode OTP telah dikirim ke ${email}`
          : `OTP berhasil dikirim (Development Mode)`,
        data: {
          expiresAt: otp.expiresAt,
          otpMethod: 'email',
          sendMode: sendResult.mode,
          // Show OTP in development mode for testing
          ...(sendResult.mode !== 'production' && { otp: otp.otpCode })
        }
      });
    } catch (emailError) {
      console.error('Email send error:', emailError);
      // Fallback: return OTP in response for development
      console.log(`🔐 OTP for ${email}: ${otp.otpCode} (Fallback - email failed)`);
      
      res.json({
        success: true,
        message: 'OTP berhasil dibuat (cek console - email gagal)',
        data: {
          expiresAt: otp.expiresAt,
          otpMethod: 'email',
          sendMode: 'development',
          otp: otp.otpCode
        }
      });
    }
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengirim OTP'
    });
  }
});

// Step 2: Verify OTP
router.post('/verify-otp', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP harus 6 digit'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array()
      });
    }

    const { phone, otp } = req.body;

    const result = await OTP.verify(phone, otp, 'registration');

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }

    res.json({
      success: true,
      message: result.message,
      data: {
        verified: true
      }
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memverifikasi OTP'
    });
  }
});

// Step 3: Complete registration
router.post('/register', registrationValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array()
      });
    }

    const {
      email, phone, fullName, nik, birthDate, birthPlace,
      gender, motherMaidenName, address, province, city,
      district, village, postalCode, occupation, companyName,
      incomeRange, incomeSource, ktpPhotoUrl, selfiePhotoUrl,
      accountType, pin
    } = req.body;

    // Check if already registered
    const [emailExists, phoneExists, nikExists] = await Promise.all([
      Customer.emailExists(email),
      Customer.phoneExists(phone),
      Customer.nikExists(nik)
    ]);

    if (emailExists) {
      return res.status(400).json({
        success: false,
        message: 'Email sudah terdaftar'
      });
    }

    if (phoneExists) {
      return res.status(400).json({
        success: false,
        message: 'Nomor HP sudah terdaftar'
      });
    }

    if (nikExists) {
      return res.status(400).json({
        success: false,
        message: 'NIK sudah terdaftar'
      });
    }

    // Create customer
    const customerResult = await Customer.create({
      email, phone, fullName, nik, birthDate, birthPlace,
      gender, motherMaidenName, address, province, city,
      district, village, postalCode, occupation, companyName,
      incomeRange, incomeSource, ktpPhotoUrl, selfiePhotoUrl, pin
    });

    // Create account
    const accountResult = await Account.create(customerResult.id, accountType);

    // Generate JWT token
    const token = jwt.sign(
      { customerId: customerResult.id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Create session
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    await pool.query(
      `INSERT INTO sessions (customer_id, token, expires_at) VALUES (?, ?, ?)`,
      [customerResult.id, token, expiresAt]
    );

    // Create welcome notification
    await pool.query(
      `INSERT INTO notifications (customer_id, title, message, type) VALUES (?, ?, ?, ?)`,
      [
        customerResult.id,
        'Selamat Datang di CIMB Niaga',
        `Hai ${fullName.split(' ')[0]}, rekening Anda berhasil dibuat. Nomor rekening: ${Account.formatAccountNumber(accountResult.accountNumber)}`,
        'info'
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil! Rekening Anda telah aktif.',
      data: {
        customer: {
          id: customerResult.id,
          customerId: customerResult.customerId,
          fullName,
          email,
          phone
        },
        account: {
          accountNumber: Account.formatAccountNumber(accountResult.accountNumber),
          accountType,
          balance: 0
        },
        token
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan registrasi'
    });
  }
});

// Resend OTP
router.post('/resend-otp', [
  body('phone').matches(/^(\+62|62|0)8[1-9][0-9]{6,10}$/).withMessage('Nomor HP tidak valid'),
  body('purpose').isIn(['registration', 'login', 'transaction', 'reset_pin']).withMessage('Purpose tidak valid'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { phone, purpose } = req.body;

    const result = await OTP.resend(phone, purpose);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }

    res.json({
      success: true,
      message: result.message,
      data: {
        expiresAt: result.expiresAt
      }
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengirim ulang OTP'
    });
  }
});

// Check if email/phone/NIK is available
router.post('/check-availability', async (req, res) => {
  try {
    const { email, phone, nik } = req.body;
    const result = {};

    if (email) {
      result.emailAvailable = !(await Customer.emailExists(email));
    }

    if (phone) {
      result.phoneAvailable = !(await Customer.phoneExists(phone));
    }

    if (nik) {
      result.nikAvailable = !(await Customer.nikExists(nik));
    }

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Check availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memeriksa ketersediaan'
    });
  }
});

module.exports = router;
