/**
 * Email Service using Nodemailer
 * 
 * Setup Instructions:
 * 1. Gunakan Gmail dengan App Password (recommended)
 *    - Buka https://myaccount.google.com/security
 *    - Aktifkan 2-Step Verification
 *    - Buat App Password (pilih "Mail" dan "Other")
 *    - Copy password 16 karakter
 * 
 * 2. Atau gunakan SMTP lain (Outlook, Yahoo, dll)
 * 
 * 3. Tambahkan ke file .env:
 *    - EMAIL_ENABLED=true
 *    - EMAIL_HOST=smtp.gmail.com
 *    - EMAIL_PORT=587
 *    - EMAIL_USER=your_email@gmail.com
 *    - EMAIL_PASSWORD=your_app_password
 *    - EMAIL_FROM=CIMB Niaga <your_email@gmail.com>
 */

const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = null;
    this.isEnabled = process.env.EMAIL_ENABLED === 'true';
    this.fromAddress = process.env.EMAIL_FROM || 'CIMB Niaga <noreply@cimbniaga.com>';
    
    if (this.isEnabled) {
      this.initializeTransporter();
    } else {
      console.log('📧 Email Service: Running in development mode (Email disabled)');
    }
  }

  /**
   * Initialize Nodemailer Transporter
   */
  initializeTransporter() {
    const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
    const port = parseInt(process.env.EMAIL_PORT) || 587;
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;

    if (user && pass) {
      this.transporter = nodemailer.createTransport({
        host: host,
        port: port,
        secure: port === 465, // true for 465, false for other ports
        auth: {
          user: user,
          pass: pass,
        },
      });

      // Verify connection
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('❌ Email Service: Connection failed -', error.message);
          this.isEnabled = false;
        } else {
          console.log('✅ Email Service initialized successfully');
          console.log(`   Host: ${host}:${port}`);
          console.log(`   From: ${this.fromAddress}`);
        }
      });
    } else {
      console.warn('⚠️ Email Service: Credentials not configured');
      console.log('   Set EMAIL_USER and EMAIL_PASSWORD in .env');
      this.isEnabled = false;
    }
  }

  /**
   * Send OTP via Email
   * @param {string} email - Recipient email address
   * @param {string} otp - OTP code
   * @returns {Promise<object>} Result object
   */
  async sendOTP(email, otp) {
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Kode OTP CIMB Niaga</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f4;">
        <table role="presentation" style="width: 100%; border-collapse: collapse;">
          <tr>
            <td align="center" style="padding: 40px 0;">
              <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #790008 0%, #B80010 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: bold;">CIMB Niaga</h1>
                    <p style="color: rgba(255,255,255,0.9); margin: 5px 0 0 0; font-size: 14px;">Mobile Banking</p>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px 30px;">
                    <h2 style="color: #333333; margin: 0 0 20px 0; font-size: 22px;">Kode Verifikasi OTP</h2>
                    <p style="color: #666666; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">
                      Gunakan kode berikut untuk verifikasi akun CIMB Niaga Mobile Anda:
                    </p>
                    
                    <!-- OTP Box -->
                    <div style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border-radius: 12px; padding: 25px; text-align: center; margin: 0 0 30px 0; border: 2px dashed #790008;">
                      <p style="margin: 0 0 10px 0; color: #666666; font-size: 14px;">Kode OTP Anda:</p>
                      <h1 style="color: #790008; font-size: 42px; letter-spacing: 8px; margin: 0; font-weight: bold;">${otp}</h1>
                    </div>
                    
                    <p style="color: #666666; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
                      ⏱️ Kode ini berlaku selama <strong>5 menit</strong>.
                    </p>
                    
                    <!-- Warning -->
                    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; border-radius: 4px; margin: 0 0 20px 0;">
                      <p style="color: #856404; font-size: 14px; margin: 0;">
                        ⚠️ <strong>Peringatan Keamanan:</strong><br>
                        Jangan berikan kode ini kepada siapapun, termasuk pihak yang mengaku dari CIMB Niaga.
                      </p>
                    </div>
                    
                    <p style="color: #999999; font-size: 13px; margin: 0;">
                      Jika Anda tidak meminta kode ini, abaikan email ini atau hubungi layanan pelanggan kami.
                    </p>
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f8f9fa; padding: 20px 30px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                    <p style="color: #999999; font-size: 12px; margin: 0 0 10px 0;">
                      © 2024 PT Bank CIMB Niaga Tbk. All rights reserved.
                    </p>
                    <p style="color: #999999; font-size: 12px; margin: 0;">
                      📞 14041 | 🌐 www.cimbniaga.com
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const textContent = `
CIMB Niaga - Kode Verifikasi OTP

Kode OTP Anda adalah: ${otp}

Kode ini berlaku selama 5 menit.

PERINGATAN: Jangan berikan kode ini kepada siapapun, termasuk pihak yang mengaku dari CIMB Niaga.

Jika Anda tidak meminta kode ini, abaikan email ini.

© 2024 PT Bank CIMB Niaga Tbk
    `;

    // Development mode - just log the OTP
    if (!this.isEnabled || !this.transporter) {
      console.log('\n' + '='.repeat(50));
      console.log('📧 EMAIL SERVICE (Development Mode)');
      console.log('='.repeat(50));
      console.log(`📬 To: ${email}`);
      console.log(`🔐 OTP: ${otp}`);
      console.log(`📝 Subject: Kode OTP CIMB Niaga`);
      console.log('='.repeat(50) + '\n');
      
      return {
        success: true,
        mode: 'development',
        message: 'OTP logged to console (development mode)',
        otp: otp // Return OTP in development for testing
      };
    }

    // Production mode - send via Email
    try {
      const mailOptions = {
        from: this.fromAddress,
        to: email,
        subject: '🔐 Kode OTP CIMB Niaga - Verifikasi Akun Anda',
        text: textContent,
        html: htmlContent,
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log(`✅ Email sent successfully to ${email}`);
      console.log(`   MessageId: ${result.messageId}`);
      
      return {
        success: true,
        mode: 'production',
        message: 'OTP sent successfully via Email',
        messageId: result.messageId
      };
    } catch (error) {
      console.error('❌ Email sending failed:', error.message);
      
      // Fallback to development mode if email fails
      console.log('\n' + '='.repeat(50));
      console.log('📧 EMAIL FALLBACK (Production Email failed)');
      console.log('='.repeat(50));
      console.log(`📬 To: ${email}`);
      console.log(`🔐 OTP: ${otp}`);
      console.log(`❌ Error: ${error.message}`);
      console.log('='.repeat(50) + '\n');
      
      return {
        success: false,
        mode: 'fallback',
        message: 'Email sending failed, OTP logged to console',
        error: error.message,
        otp: otp // Return OTP as fallback for testing
      };
    }
  }

  /**
   * Send custom email
   * @param {string} to - Recipient email
   * @param {string} subject - Email subject
   * @param {string} text - Plain text content
   * @param {string} html - HTML content (optional)
   * @returns {Promise<object>} Result object
   */
  async sendEmail(to, subject, text, html = null) {
    if (!this.isEnabled || !this.transporter) {
      console.log(`📧 [DEV] Email to ${to}: ${subject}`);
      return { success: true, mode: 'development' };
    }

    try {
      const mailOptions = {
        from: this.fromAddress,
        to: to,
        subject: subject,
        text: text,
        ...(html && { html: html }),
      };

      const result = await this.transporter.sendMail(mailOptions);
      return { 
        success: true, 
        mode: 'production', 
        messageId: result.messageId 
      };
    } catch (error) {
      console.error('Email error:', error.message);
      return { success: false, error: error.message };
    }
  }
}

// Export singleton instance
module.exports = new EmailService();
