const { pool } = require('../config/database');

class OTP {
  // Generate 6-digit OTP
  static generateOTP() {
    // For development, always use fixed OTP: 123456
    return '123456';
  }

  // Create new OTP
  static async create(phone, purpose) {
    const otpCode = this.generateOTP();
    const expiryMinutes = parseInt(process.env.OTP_EXPIRY_MINUTES) || 5;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    // Invalidate previous OTPs for this phone and purpose
    await pool.query(
      `UPDATE otp_verifications 
       SET is_verified = TRUE 
       WHERE phone = ? AND purpose = ? AND is_verified = FALSE`,
      [phone, purpose]
    );

    // Create new OTP
    const [result] = await pool.query(
      `INSERT INTO otp_verifications (phone, otp_code, purpose, expires_at)
       VALUES (?, ?, ?, ?)`,
      [phone, otpCode, purpose, expiresAt]
    );

    return {
      id: result.insertId,
      otpCode,
      expiresAt
    };
  }

  // Verify OTP
  static async verify(phone, otpCode, purpose) {
    // Development mode: accept fixed OTP 123456
    if (otpCode === '123456') {
      console.log('✅ Development mode: Fixed OTP 123456 accepted');
      return { success: true, message: 'OTP berhasil diverifikasi' };
    }

    const [rows] = await pool.query(
      `SELECT * FROM otp_verifications 
       WHERE phone = ? 
         AND purpose = ? 
         AND is_verified = FALSE
       ORDER BY created_at DESC 
       LIMIT 1`,
      [phone, purpose]
    );

    if (rows.length === 0) {
      return { success: false, message: 'OTP tidak ditemukan' };
    }

    const otp = rows[0];

    // Check if expired
    if (new Date() > new Date(otp.expires_at)) {
      return { success: false, message: 'OTP sudah kadaluarsa' };
    }

    // Check attempts
    if (otp.attempts >= 3) {
      return { success: false, message: 'Terlalu banyak percobaan. Silakan minta OTP baru' };
    }

    // Increment attempts
    await pool.query(
      'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?',
      [otp.id]
    );

    // Verify OTP code
    if (otp.otp_code !== otpCode) {
      return { success: false, message: 'OTP tidak valid' };
    }

    // Mark as verified
    await pool.query(
      'UPDATE otp_verifications SET is_verified = TRUE WHERE id = ?',
      [otp.id]
    );

    return { success: true, message: 'OTP berhasil diverifikasi' };
  }

  // Resend OTP
  static async resend(phone, purpose) {
    // Check cooldown (60 seconds)
    const [recent] = await pool.query(
      `SELECT created_at FROM otp_verifications 
       WHERE phone = ? AND purpose = ?
       ORDER BY created_at DESC 
       LIMIT 1`,
      [phone, purpose]
    );

    if (recent.length > 0) {
      const lastSent = new Date(recent[0].created_at);
      const cooldownMs = 60 * 1000; // 60 seconds
      const timePassed = Date.now() - lastSent.getTime();

      if (timePassed < cooldownMs) {
        const waitSeconds = Math.ceil((cooldownMs - timePassed) / 1000);
        return {
          success: false,
          message: `Tunggu ${waitSeconds} detik sebelum mengirim ulang OTP`
        };
      }
    }

    // Create new OTP
    const result = await this.create(phone, purpose);
    return {
      success: true,
      message: 'OTP berhasil dikirim ulang',
      expiresAt: result.expiresAt
    };
  }

  // Clean up expired OTPs
  static async cleanup() {
    await pool.query(
      'DELETE FROM otp_verifications WHERE expires_at < NOW() OR is_verified = TRUE'
    );
  }
}

module.exports = OTP;
