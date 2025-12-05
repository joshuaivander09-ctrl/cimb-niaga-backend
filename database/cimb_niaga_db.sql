-- =====================================================
-- CIMB NIAGA DIGITAL BANKING DATABASE
-- Database: cimb_niaga_db
-- =====================================================

-- Create database
CREATE DATABASE IF NOT EXISTS cimb_niaga_db;
USE cimb_niaga_db;

-- =====================================================
-- TABLE: customers
-- Stores customer registration and personal data
-- =====================================================
CREATE TABLE IF NOT EXISTS customers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id VARCHAR(20) UNIQUE NOT NULL COMMENT 'Unique customer identifier (CN + timestamp)',
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    pin_hash VARCHAR(255) NOT NULL COMMENT 'Bcrypt hashed PIN',
    full_name VARCHAR(100) NOT NULL,
    nik VARCHAR(16) UNIQUE NOT NULL COMMENT 'Nomor Induk Kependudukan (16 digits)',
    birth_date DATE NOT NULL,
    birth_place VARCHAR(100) NOT NULL,
    gender ENUM('male', 'female') NOT NULL,
    mother_maiden_name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    province VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL COMMENT 'Kecamatan',
    village VARCHAR(100) NOT NULL COMMENT 'Kelurahan',
    postal_code VARCHAR(10) NOT NULL,
    occupation VARCHAR(100) NULL,
    company_name VARCHAR(100) NULL,
    income_range VARCHAR(50) NULL COMMENT 'Range pendapatan per bulan',
    income_source VARCHAR(100) NULL COMMENT 'Sumber pendapatan',
    ktp_photo_url VARCHAR(255) NULL COMMENT 'URL foto KTP',
    selfie_photo_url VARCHAR(255) NULL COMMENT 'URL foto selfie dengan KTP',
    status ENUM('pending', 'active', 'suspended', 'closed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_customer_phone (phone),
    INDEX idx_customer_email (email),
    INDEX idx_customer_nik (nik),
    INDEX idx_customer_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: accounts
-- Stores bank account information
-- =====================================================
CREATE TABLE IF NOT EXISTS accounts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    account_number VARCHAR(20) UNIQUE NOT NULL COMMENT 'Format: 5089XXXXXXXXXXXX (16 digits)',
    customer_id INT NOT NULL,
    account_type ENUM('xtra', 'tabunganku', 'junior', 'deposito') NOT NULL,
    balance DECIMAL(15, 2) DEFAULT 0.00,
    status ENUM('active', 'dormant', 'frozen', 'closed') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    INDEX idx_account_number (account_number),
    INDEX idx_account_customer (customer_id),
    INDEX idx_account_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: transactions
-- Stores all transaction history
-- =====================================================
CREATE TABLE IF NOT EXISTS transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_id VARCHAR(30) UNIQUE NOT NULL COMMENT 'Format: TRX + date + timestamp + random',
    account_id INT NOT NULL,
    transaction_type ENUM('credit', 'debit', 'transfer_in', 'transfer_out', 'topup', 'payment') NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    balance_before DECIMAL(15, 2) NOT NULL,
    balance_after DECIMAL(15, 2) NOT NULL,
    description VARCHAR(255) NULL,
    reference_number VARCHAR(50) NULL COMMENT 'Reference for linked transactions',
    recipient_account VARCHAR(20) NULL COMMENT 'For transfers',
    recipient_name VARCHAR(100) NULL,
    recipient_bank VARCHAR(100) NULL,
    status ENUM('pending', 'success', 'failed', 'reversed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    INDEX idx_transaction_account (account_id),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_transaction_status (status),
    INDEX idx_transaction_date (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: otp_verifications
-- Stores OTP codes for verification
-- =====================================================
CREATE TABLE IF NOT EXISTS otp_verifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    phone VARCHAR(20) NOT NULL,
    otp_code VARCHAR(6) NOT NULL,
    purpose ENUM('registration', 'login', 'transaction', 'reset_pin') NOT NULL,
    attempts INT DEFAULT 0 COMMENT 'Number of verification attempts',
    is_verified BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_otp_phone (phone),
    INDEX idx_otp_purpose (purpose),
    INDEX idx_otp_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: sessions
-- Stores user login sessions
-- =====================================================
CREATE TABLE IF NOT EXISTS sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    token VARCHAR(500) NOT NULL,
    device_info VARCHAR(255) NULL COMMENT 'User agent or device info',
    ip_address VARCHAR(50) NULL,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    INDEX idx_session_customer (customer_id),
    INDEX idx_session_token (token(255)),
    INDEX idx_session_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: notifications
-- Stores user notifications
-- =====================================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('info', 'promo', 'transaction', 'security') NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    INDEX idx_notification_customer (customer_id),
    INDEX idx_notification_read (is_read),
    INDEX idx_notification_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: transfer_favorites
-- Stores favorite transfer recipients
-- =====================================================
CREATE TABLE IF NOT EXISTS transfer_favorites (
    id INT PRIMARY KEY AUTO_INCREMENT,
    customer_id INT NOT NULL,
    account_number VARCHAR(20) NOT NULL,
    account_name VARCHAR(100) NOT NULL,
    bank_name VARCHAR(100) NOT NULL DEFAULT 'CIMB Niaga',
    alias VARCHAR(50) NULL COMMENT 'Custom name for the recipient',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    UNIQUE KEY unique_favorite (customer_id, account_number, bank_name),
    INDEX idx_favorite_customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: bill_payments
-- Stores bill payment history
-- =====================================================
CREATE TABLE IF NOT EXISTS bill_payments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_id INT NOT NULL,
    bill_type VARCHAR(50) NOT NULL COMMENT 'PLN, PDAM, Telkom, etc.',
    bill_number VARCHAR(50) NOT NULL COMMENT 'Customer number for the bill',
    bill_period VARCHAR(20) NULL COMMENT 'Billing period',
    bill_name VARCHAR(100) NULL COMMENT 'Name on the bill',
    admin_fee DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    INDEX idx_bill_type (bill_type),
    INDEX idx_bill_number (bill_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- SAMPLE DATA (for testing)
-- =====================================================

-- Insert sample customers (PIN: 123456 for all users)
-- Password hash for '123456' using bcrypt: $2a$10$N9qo8uLOickgx2ZMRZoMy.MqrqKjG0X0N6i6p.p6X.6X6X6X6X6X6

-- User 1: John Doe
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040001',
    'john.doe@email.com',
    '081234567890',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeQpYvA7./Uc9U3rVbNlHHPVnUFBqMEai',
    'John Doe',
    '3201234567890001',
    '1990-05-15',
    'Jakarta',
    'male',
    'Maria Doe',
    'Jl. Sudirman No. 123, RT 001/RW 002',
    'DKI Jakarta',
    'Jakarta Selatan',
    'Kebayoran Baru',
    'Senayan',
    '12190',
    'Karyawan Swasta',
    'PT Technology Indonesia',
    '10000000-25000000',
    'Gaji',
    'active'
);

-- User 2: Sarah Wijaya
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040002',
    'sarah.wijaya@email.com',
    '081298765432',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeQpYvA7./Uc9U3rVbNlHHPVnUFBqMEai',
    'Sarah Wijaya',
    '3275098712340002',
    '1995-08-22',
    'Bandung',
    'female',
    'Dewi Kusuma',
    'Jl. Dago No. 45, RT 005/RW 010',
    'Jawa Barat',
    'Bandung',
    'Coblong',
    'Dago',
    '40135',
    'Wiraswasta',
    'CV Kreatif Nusantara',
    '25000000-50000000',
    'Usaha',
    'active'
);

-- User 3: Budi Santoso
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040003',
    'budi.santoso@email.com',
    '081356789012',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeQpYvA7./Uc9U3rVbNlHHPVnUFBqMEai',
    'Budi Santoso',
    '3578056709880003',
    '1988-09-17',
    'Surabaya',
    'male',
    'Siti Rahayu',
    'Jl. Pemuda No. 78, RT 003/RW 006',
    'Jawa Timur',
    'Surabaya',
    'Tegalsari',
    'Embong Kaliasin',
    '60271',
    'Profesional',
    'PT Bank Digital Indonesia',
    '50000000-100000000',
    'Gaji',
    'active'
);

-- Insert accounts for all customers
-- Account for John Doe
INSERT INTO accounts (
    account_number, customer_id, account_type, balance, status
) VALUES (
    '5089001234567890',
    1,
    'xtra',
    1500000.00,
    'active'
);

-- Account for Sarah Wijaya
INSERT INTO accounts (
    account_number, customer_id, account_type, balance, status
) VALUES (
    '5089002345678901',
    2,
    'xtra',
    5750000.00,
    'active'
);

-- Account for Budi Santoso (2 accounts)
INSERT INTO accounts (
    account_number, customer_id, account_type, balance, status
) VALUES (
    '5089003456789012',
    3,
    'xtra',
    25000000.00,
    'active'
);

INSERT INTO accounts (
    account_number, customer_id, account_type, balance, status
) VALUES (
    '5089003456789013',
    3,
    'deposito',
    100000000.00,
    'active'
);

-- Insert sample transactions for John Doe
INSERT INTO transactions (
    transaction_id, account_id, transaction_type, amount,
    balance_before, balance_after, description, status
) VALUES 
(
    'TRX20241204000001',
    1,
    'credit',
    1000000.00,
    0.00,
    1000000.00,
    'Setoran awal pembukaan rekening',
    'success'
),
(
    'TRX20241204000002',
    1,
    'topup',
    500000.00,
    1000000.00,
    1500000.00,
    'Top Up via Virtual Account',
    'success'
);

-- Insert sample transactions for Sarah Wijaya
INSERT INTO transactions (
    transaction_id, account_id, transaction_type, amount,
    balance_before, balance_after, description, status
) VALUES 
(
    'TRX20241204000003',
    2,
    'credit',
    5000000.00,
    0.00,
    5000000.00,
    'Setoran awal pembukaan rekening',
    'success'
),
(
    'TRX20241204000004',
    2,
    'topup',
    1000000.00,
    5000000.00,
    6000000.00,
    'Top Up via GoPay',
    'success'
),
(
    'TRX20241204000005',
    2,
    'payment',
    250000.00,
    6000000.00,
    5750000.00,
    'Pembayaran PLN - 123456789012',
    'success'
);

-- Insert sample transactions for Budi Santoso
INSERT INTO transactions (
    transaction_id, account_id, transaction_type, amount,
    balance_before, balance_after, description, status
) VALUES 
(
    'TRX20241204000006',
    3,
    'credit',
    50000000.00,
    0.00,
    50000000.00,
    'Setoran awal pembukaan rekening',
    'success'
),
(
    'TRX20241204000007',
    3,
    'transfer_out',
    25000000.00,
    50000000.00,
    25000000.00,
    'Transfer ke Deposito',
    'success'
),
(
    'TRX20241204000008',
    4,
    'credit',
    100000000.00,
    0.00,
    100000000.00,
    'Pembukaan Deposito 12 Bulan',
    'success'
);

-- Insert welcome notifications for all users
INSERT INTO notifications (
    customer_id, title, message, type
) VALUES 
(
    1,
    'Selamat Datang di CIMB Niaga',
    'Hai John, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0012 3456 7890',
    'info'
),
(
    1,
    'Promo Cashback 50%',
    'Dapatkan cashback hingga 50% untuk transaksi di merchant pilihan. Berlaku hingga 31 Desember 2024.',
    'promo'
),
(
    2,
    'Selamat Datang di CIMB Niaga',
    'Hai Sarah, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0023 4567 8901',
    'info'
),
(
    2,
    'Pembayaran Berhasil',
    'Pembayaran PLN sebesar Rp 250.000 berhasil. Terima kasih telah menggunakan CIMB Niaga.',
    'transaction'
),
(
    3,
    'Selamat Datang di CIMB Niaga',
    'Hai Budi, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0034 5678 9012',
    'info'
),
(
    3,
    'Deposito Berhasil Dibuka',
    'Deposito Digital Anda sebesar Rp 100.000.000 dengan tenor 12 bulan berhasil dibuka.',
    'transaction'
),
(
    3,
    'Tips Keamanan',
    'Jangan pernah membagikan PIN atau OTP Anda kepada siapapun termasuk petugas bank.',
    'security'
);

-- Insert transfer favorites
INSERT INTO transfer_favorites (customer_id, account_number, account_name, bank_name, alias) VALUES
(1, '5089002345678901', 'Sarah Wijaya', 'CIMB Niaga', 'Sarah'),
(1, '5089003456789012', 'Budi Santoso', 'CIMB Niaga', 'Pak Budi'),
(2, '5089001234567890', 'John Doe', 'CIMB Niaga', 'John'),
(3, '5089001234567890', 'John Doe', 'CIMB Niaga', NULL),
(3, '5089002345678901', 'Sarah Wijaya', 'CIMB Niaga', 'Sarah W');

-- =====================================================
-- VIEWS
-- =====================================================

-- View for account summary with customer info
CREATE OR REPLACE VIEW v_account_summary AS
SELECT 
    a.id AS account_id,
    a.account_number,
    a.account_type,
    a.balance,
    a.status AS account_status,
    c.id AS customer_id,
    c.customer_id AS cust_number,
    c.full_name,
    c.email,
    c.phone,
    a.created_at AS account_created
FROM accounts a
JOIN customers c ON a.customer_id = c.id;

-- View for transaction history with account info
CREATE OR REPLACE VIEW v_transaction_history AS
SELECT 
    t.id AS transaction_id,
    t.transaction_id AS trx_number,
    t.transaction_type,
    t.amount,
    t.balance_before,
    t.balance_after,
    t.description,
    t.recipient_account,
    t.recipient_name,
    t.recipient_bank,
    t.status,
    t.created_at,
    a.account_number,
    a.account_type,
    c.full_name AS account_holder
FROM transactions t
JOIN accounts a ON t.account_id = a.id
JOIN customers c ON a.customer_id = c.id;

-- =====================================================
-- STORED PROCEDURES
-- =====================================================

DELIMITER //

-- Procedure: Get account balance
CREATE PROCEDURE sp_get_balance(IN p_account_number VARCHAR(20))
BEGIN
    SELECT 
        account_number,
        balance,
        status,
        updated_at AS last_updated
    FROM accounts 
    WHERE account_number = p_account_number;
END //

-- Procedure: Process internal transfer
CREATE PROCEDURE sp_internal_transfer(
    IN p_from_account VARCHAR(20),
    IN p_to_account VARCHAR(20),
    IN p_amount DECIMAL(15,2),
    IN p_description VARCHAR(255),
    OUT p_result VARCHAR(50),
    OUT p_message VARCHAR(255)
)
BEGIN
    DECLARE v_from_id INT;
    DECLARE v_to_id INT;
    DECLARE v_from_balance DECIMAL(15,2);
    DECLARE v_to_balance DECIMAL(15,2);
    DECLARE v_trx_id VARCHAR(30);
    
    -- Error handler
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result = 'FAILED';
        SET p_message = 'Transaction failed due to database error';
    END;
    
    START TRANSACTION;
    
    -- Get source account
    SELECT id, balance INTO v_from_id, v_from_balance
    FROM accounts 
    WHERE account_number = p_from_account AND status = 'active'
    FOR UPDATE;
    
    IF v_from_id IS NULL THEN
        SET p_result = 'FAILED';
        SET p_message = 'Source account not found or inactive';
        ROLLBACK;
    ELSEIF v_from_balance < p_amount THEN
        SET p_result = 'FAILED';
        SET p_message = 'Insufficient balance';
        ROLLBACK;
    ELSE
        -- Get destination account
        SELECT id, balance INTO v_to_id, v_to_balance
        FROM accounts 
        WHERE account_number = p_to_account AND status = 'active'
        FOR UPDATE;
        
        IF v_to_id IS NULL THEN
            SET p_result = 'FAILED';
            SET p_message = 'Destination account not found or inactive';
            ROLLBACK;
        ELSE
            -- Generate transaction ID
            SET v_trx_id = CONCAT('TRX', DATE_FORMAT(NOW(), '%Y%m%d%H%i%s'), LPAD(FLOOR(RAND() * 10000), 4, '0'));
            
            -- Deduct from source
            UPDATE accounts SET balance = balance - p_amount WHERE id = v_from_id;
            
            -- Add to destination
            UPDATE accounts SET balance = balance + p_amount WHERE id = v_to_id;
            
            -- Record outgoing transaction
            INSERT INTO transactions (transaction_id, account_id, transaction_type, amount, balance_before, balance_after, description, recipient_account, status)
            VALUES (v_trx_id, v_from_id, 'transfer_out', p_amount, v_from_balance, v_from_balance - p_amount, p_description, p_to_account, 'success');
            
            -- Record incoming transaction
            INSERT INTO transactions (transaction_id, account_id, transaction_type, amount, balance_before, balance_after, description, reference_number, status)
            VALUES (CONCAT(v_trx_id, '-IN'), v_to_id, 'transfer_in', p_amount, v_to_balance, v_to_balance + p_amount, p_description, v_trx_id, 'success');
            
            COMMIT;
            
            SET p_result = 'SUCCESS';
            SET p_message = CONCAT('Transfer successful. Transaction ID: ', v_trx_id);
        END IF;
    END IF;
END //

DELIMITER ;

-- =====================================================
-- TRIGGERS
-- =====================================================

DELIMITER //

-- Trigger: Log balance changes (placeholder - add audit table if needed)
CREATE TRIGGER tr_account_balance_update
AFTER UPDATE ON accounts
FOR EACH ROW
BEGIN
    IF OLD.balance != NEW.balance THEN
        -- Placeholder: Add audit logging here if needed
        -- Example: INSERT INTO balance_audit_log (account_id, old_balance, new_balance, changed_at)
        -- VALUES (NEW.id, OLD.balance, NEW.balance, NOW());
        SET @dummy = 1;
    END IF;
END //

DELIMITER ;

-- =====================================================
-- GRANTS (adjust according to your user)
-- =====================================================
-- GRANT ALL PRIVILEGES ON cimb_niaga_db.* TO 'your_user'@'localhost';
-- FLUSH PRIVILEGES;

-- =====================================================
-- END OF SCRIPT
-- =====================================================
