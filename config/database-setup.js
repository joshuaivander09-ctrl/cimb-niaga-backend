require('dotenv').config();
const mysql = require('mysql2/promise');

const setupDatabase = async () => {
  let connection;
  
  try {
    // Connect without database first
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });

    const dbName = process.env.DB_NAME || 'cimb_niaga_db';

    console.log('🔧 Setting up CIMB Niaga Database...\n');

    // Create database
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName}`);
    console.log(`✅ Database '${dbName}' created/verified`);

    // Use database
    await connection.query(`USE ${dbName}`);

    // Create customers table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id INT PRIMARY KEY AUTO_INCREMENT,
        customer_id VARCHAR(20) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        phone VARCHAR(20) UNIQUE NOT NULL,
        pin_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        nik VARCHAR(16) UNIQUE NOT NULL,
        birth_date DATE NOT NULL,
        birth_place VARCHAR(100) NOT NULL,
        gender ENUM('male', 'female') NOT NULL,
        mother_maiden_name VARCHAR(100) NOT NULL,
        address TEXT NOT NULL,
        province VARCHAR(100) NOT NULL,
        city VARCHAR(100) NOT NULL,
        district VARCHAR(100) NOT NULL,
        village VARCHAR(100) NOT NULL,
        postal_code VARCHAR(10) NOT NULL,
        occupation VARCHAR(100),
        company_name VARCHAR(100),
        income_range VARCHAR(50),
        income_source VARCHAR(100),
        ktp_photo_url VARCHAR(255),
        selfie_photo_url VARCHAR(255),
        status ENUM('pending', 'active', 'suspended', 'closed') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Table "customers" created/verified');

    // Create accounts table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS accounts (
        id INT PRIMARY KEY AUTO_INCREMENT,
        account_number VARCHAR(20) UNIQUE NOT NULL,
        customer_id INT NOT NULL,
        account_type ENUM('xtra', 'tabunganku', 'junior', 'deposito') NOT NULL,
        balance DECIMAL(15, 2) DEFAULT 0.00,
        status ENUM('active', 'dormant', 'frozen', 'closed') DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Table "accounts" created/verified');

    // Create transactions table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        transaction_id VARCHAR(30) UNIQUE NOT NULL,
        account_id INT NOT NULL,
        transaction_type ENUM('credit', 'debit', 'transfer_in', 'transfer_out', 'topup', 'payment') NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        balance_before DECIMAL(15, 2) NOT NULL,
        balance_after DECIMAL(15, 2) NOT NULL,
        description VARCHAR(255),
        reference_number VARCHAR(50),
        recipient_account VARCHAR(20),
        recipient_name VARCHAR(100),
        recipient_bank VARCHAR(100),
        status ENUM('pending', 'success', 'failed', 'reversed') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Table "transactions" created/verified');

    // Create otp_verifications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS otp_verifications (
        id INT PRIMARY KEY AUTO_INCREMENT,
        phone VARCHAR(20) NOT NULL,
        otp_code VARCHAR(6) NOT NULL,
        purpose ENUM('registration', 'login', 'transaction', 'reset_pin') NOT NULL,
        attempts INT DEFAULT 0,
        is_verified BOOLEAN DEFAULT FALSE,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Table "otp_verifications" created/verified');

    // Create sessions table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        customer_id INT NOT NULL,
        token VARCHAR(500) NOT NULL,
        device_info VARCHAR(255),
        ip_address VARCHAR(50),
        is_active BOOLEAN DEFAULT TRUE,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Table "sessions" created/verified');

    // Create notifications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT PRIMARY KEY AUTO_INCREMENT,
        customer_id INT NOT NULL,
        title VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        type ENUM('info', 'promo', 'transaction', 'security') NOT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Table "notifications" created/verified');

    // Create indexes for better performance
    await connection.query(`CREATE INDEX IF NOT EXISTS idx_customer_phone ON customers(phone)`);
    await connection.query(`CREATE INDEX IF NOT EXISTS idx_customer_email ON customers(email)`);
    await connection.query(`CREATE INDEX IF NOT EXISTS idx_account_number ON accounts(account_number)`);
    await connection.query(`CREATE INDEX IF NOT EXISTS idx_transaction_account ON transactions(account_id)`);
    await connection.query(`CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_verifications(phone)`);
    console.log('✅ Indexes created/verified');

    console.log('\n🎉 Database setup completed successfully!');
    console.log('\n📋 Database Schema:');
    console.log('   - customers: User registration data');
    console.log('   - accounts: Bank account information');
    console.log('   - transactions: Transaction history');
    console.log('   - otp_verifications: OTP for verification');
    console.log('   - sessions: User login sessions');
    console.log('   - notifications: User notifications');

  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Run setup
setupDatabase();
