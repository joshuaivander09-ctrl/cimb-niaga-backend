const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const { Customer } = require('../models');
const { pool } = require('../config/database');

const router = express.Router();

// Get profile
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const customer = req.customer;

    res.json({
      success: true,
      data: {
        customerId: customer.customer_id,
        fullName: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        nik: maskNIK(customer.nik),
        birthDate: customer.birth_date,
        birthPlace: customer.birth_place,
        gender: customer.gender,
        address: customer.address,
        province: customer.province,
        city: customer.city,
        district: customer.district,
        village: customer.village,
        postalCode: customer.postal_code,
        occupation: customer.occupation,
        companyName: customer.company_name,
        incomeRange: customer.income_range,
        status: customer.status,
        createdAt: customer.created_at
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan profil'
    });
  }
});

// Update profile (limited fields)
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const allowedFields = ['address', 'province', 'city', 'district', 'village', 'postalCode', 'occupation', 'companyName'];
    const updateData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diubah'
      });
    }

    await Customer.update(req.customer.id, updateData);

    res.json({
      success: true,
      message: 'Profil berhasil diperbarui'
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui profil'
    });
  }
});

// Get notifications
router.get('/notifications', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [notifications] = await pool.query(
      `SELECT * FROM notifications 
       WHERE customer_id = ? 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [req.customer.id, parseInt(limit), offset]
    );

    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM notifications WHERE customer_id = ?',
      [req.customer.id]
    );

    const [unreadCount] = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE customer_id = ? AND is_read = FALSE',
      [req.customer.id]
    );

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount: unreadCount[0].count,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          totalPages: Math.ceil(countResult[0].total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan notifikasi'
    });
  }
});

// Mark notification as read
router.put('/notifications/:id/read', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = ? AND customer_id = ?',
      [id, req.customer.id]
    );

    res.json({
      success: true,
      message: 'Notifikasi ditandai sudah dibaca'
    });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui notifikasi'
    });
  }
});

// Mark all notifications as read
router.put('/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE customer_id = ?',
      [req.customer.id]
    );

    res.json({
      success: true,
      message: 'Semua notifikasi ditandai sudah dibaca'
    });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui notifikasi'
    });
  }
});

// Get active sessions
router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    const [sessions] = await pool.query(
      `SELECT id, device_info, ip_address, created_at, expires_at,
              (token = ?) as is_current
       FROM sessions 
       WHERE customer_id = ? AND is_active = TRUE AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [req.token, req.customer.id]
    );

    res.json({
      success: true,
      data: {
        sessions: sessions.map(s => ({
          id: s.id,
          deviceInfo: s.device_info,
          ipAddress: s.ip_address,
          createdAt: s.created_at,
          expiresAt: s.expires_at,
          isCurrent: s.is_current === 1
        }))
      }
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan daftar sesi'
    });
  }
});

// Terminate specific session
router.delete('/sessions/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      'UPDATE sessions SET is_active = FALSE WHERE id = ? AND customer_id = ?',
      [id, req.customer.id]
    );

    res.json({
      success: true,
      message: 'Sesi berhasil dihentikan'
    });
  } catch (error) {
    console.error('Terminate session error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghentikan sesi'
    });
  }
});

// Helper function
function maskNIK(nik) {
  if (!nik) return '';
  return nik.substring(0, 4) + '********' + nik.substring(12);
}

module.exports = router;
