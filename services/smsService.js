/**
 * SMS Service using AWS SNS (Simple Notification Service)
 * 
 * Setup Instructions:
 * 1. Buat akun AWS di https://aws.amazon.com
 * 2. Buka IAM Console, buat user dengan akses programatik
 * 3. Attach policy: AmazonSNSFullAccess
 * 4. Simpan Access Key ID dan Secret Access Key
 * 5. Tambahkan ke file .env:
 *    - AWS_ACCESS_KEY_ID=your_access_key
 *    - AWS_SECRET_ACCESS_KEY=your_secret_key
 *    - AWS_REGION=ap-southeast-1 (Singapore, dekat Indonesia)
 *    - SMS_ENABLED=true
 * 
 * AWS SNS Pricing (Indonesia):
 * - Transactional SMS: ~$0.0135 per SMS
 * - Free tier: 100 SMS/bulan
 * 
 * Sandbox Mode:
 * - Awalnya di sandbox mode
 * - Perlu verify nomor tujuan di SNS Console
 * - Atau request production access untuk unlimited
 */

const { SNSClient, PublishCommand, SetSMSAttributesCommand } = require('@aws-sdk/client-sns');

class SMSService {
  constructor() {
    this.client = null;
    this.isEnabled = process.env.SMS_ENABLED === 'true';
    this.provider = process.env.SMS_PROVIDER || 'aws'; // 'aws' or 'twilio'
    
    if (this.isEnabled) {
      this.initializeAWS();
    } else {
      console.log('📱 SMS Service: Running in development mode (SMS disabled)');
    }
  }

  /**
   * Initialize AWS SNS Client
   */
  initializeAWS() {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const region = process.env.AWS_REGION || 'ap-southeast-1';

    if (accessKeyId && secretAccessKey) {
      this.client = new SNSClient({
        region: region,
        credentials: {
          accessKeyId: accessKeyId,
          secretAccessKey: secretAccessKey,
        },
      });
      console.log('✅ SMS Service initialized with AWS SNS');
      console.log(`   Region: ${region}`);
      
      // Set SMS attributes for better delivery
      this.setSMSAttributes();
    } else {
      console.warn('⚠️ SMS Service: AWS credentials not configured');
      console.log('   Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env');
      this.isEnabled = false;
    }
  }

  /**
   * Set SMS attributes for better delivery
   */
  async setSMSAttributes() {
    try {
      const command = new SetSMSAttributesCommand({
        attributes: {
          'DefaultSMSType': 'Transactional', // Higher delivery priority
          'DefaultSenderID': 'CIMBNiaga',    // Sender ID (may not work in all countries)
        },
      });
      await this.client.send(command);
      console.log('   SMS attributes configured');
    } catch (error) {
      console.log('   Note: Could not set SMS attributes (this is normal in sandbox)');
    }
  }

  /**
   * Format phone number to international format (E.164)
   * @param {string} phone - Phone number
   * @returns {string} Formatted phone number
   */
  formatPhoneNumber(phone) {
    // Remove any spaces, dashes, or parentheses
    let formatted = phone.replace(/[\s\-\(\)]/g, '');
    
    // Convert Indonesian format to international E.164
    if (formatted.startsWith('0')) {
      formatted = '+62' + formatted.substring(1);
    } else if (formatted.startsWith('62')) {
      formatted = '+' + formatted;
    } else if (!formatted.startsWith('+')) {
      formatted = '+62' + formatted;
    }
    
    return formatted;
  }

  /**
   * Send OTP via SMS using AWS SNS
   * @param {string} phone - Recipient phone number
   * @param {string} otp - OTP code
   * @returns {Promise<object>} Result object
   */
  async sendOTP(phone, otp) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `[CIMB Niaga] Kode OTP Anda adalah: ${otp}. Berlaku selama 5 menit. Jangan berikan kode ini kepada siapapun.`;

    // Development mode - just log the OTP
    if (!this.isEnabled || !this.client) {
      console.log('\n' + '='.repeat(50));
      console.log('📱 SMS SERVICE (Development Mode)');
      console.log('='.repeat(50));
      console.log(`📞 To: ${formattedPhone}`);
      console.log(`🔐 OTP: ${otp}`);
      console.log(`💬 Message: ${message}`);
      console.log('='.repeat(50) + '\n');
      
      return {
        success: true,
        mode: 'development',
        message: 'OTP logged to console (development mode)',
        otp: otp // Return OTP in development for testing
      };
    }

    // Production mode - send via AWS SNS
    try {
      const command = new PublishCommand({
        PhoneNumber: formattedPhone,
        Message: message,
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional', // Higher delivery priority
          },
          'AWS.SNS.SMS.SenderID': {
            DataType: 'String',
            StringValue: 'CIMBNiaga',
          },
        },
      });

      const result = await this.client.send(command);
      console.log(`✅ SMS sent successfully to ${formattedPhone}`);
      console.log(`   MessageId: ${result.MessageId}`);
      
      return {
        success: true,
        mode: 'production',
        message: 'OTP sent successfully via AWS SNS',
        messageId: result.MessageId
      };
    } catch (error) {
      console.error('❌ SMS sending failed:', error.message);
      
      // Check for common errors
      let errorMessage = error.message;
      if (error.name === 'AuthorizationErrorException') {
        errorMessage = 'Phone number not verified in AWS SNS Sandbox. Please verify the number in AWS Console.';
      }
      
      // Fallback to development mode if SMS fails
      console.log('\n' + '='.repeat(50));
      console.log('📱 SMS FALLBACK (Production SMS failed)');
      console.log('='.repeat(50));
      console.log(`📞 To: ${formattedPhone}`);
      console.log(`🔐 OTP: ${otp}`);
      console.log(`❌ Error: ${errorMessage}`);
      console.log('='.repeat(50) + '\n');
      
      return {
        success: false,
        mode: 'fallback',
        message: 'SMS sending failed, OTP logged to console',
        error: errorMessage,
        otp: otp // Return OTP as fallback for testing
      };
    }
  }

  /**
   * Send custom SMS message
   * @param {string} phone - Recipient phone number
   * @param {string} message - Message content
   * @returns {Promise<object>} Result object
   */
  async sendMessage(phone, message) {
    const formattedPhone = this.formatPhoneNumber(phone);

    if (!this.isEnabled || !this.client) {
      console.log(`📱 [DEV] SMS to ${formattedPhone}: ${message}`);
      return { success: true, mode: 'development' };
    }

    try {
      const command = new PublishCommand({
        PhoneNumber: formattedPhone,
        Message: message,
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional',
          },
        },
      });

      const result = await this.client.send(command);
      return { 
        success: true, 
        mode: 'production', 
        messageId: result.MessageId 
      };
    } catch (error) {
      console.error('SMS error:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Check SMS delivery status (if using SNS topics)
   * @param {string} messageId - The message ID from sendOTP
   * @returns {Promise<object>} Status object
   */
  async checkDeliveryStatus(messageId) {
    // Note: Direct SMS doesn't provide delivery reports
    // For delivery reports, you need to set up CloudWatch Logs
    return {
      messageId: messageId,
      status: 'sent',
      note: 'Delivery status requires CloudWatch Logs configuration'
    };
  }
}

// Export singleton instance
module.exports = new SMSService();
