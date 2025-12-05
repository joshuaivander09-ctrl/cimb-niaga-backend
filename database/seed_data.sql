-- =====================================================
-- CIMB NIAGA - SEED DATA
-- Run this file to add sample users to existing database
-- =====================================================

USE cimb_niaga_db;

-- Clear existing data (optional - uncomment if needed)
-- SET FOREIGN_KEY_CHECKS = 0;
-- TRUNCATE TABLE transfer_favorites;
-- TRUNCATE TABLE bill_payments;
-- TRUNCATE TABLE notifications;
-- TRUNCATE TABLE transactions;
-- TRUNCATE TABLE accounts;
-- TRUNCATE TABLE sessions;
-- TRUNCATE TABLE otp_verifications;
-- TRUNCATE TABLE customers;
-- SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================
-- DELETE existing sample data (if re-running)
-- =====================================================
DELETE FROM transfer_favorites WHERE customer_id IN (1, 2, 3);
DELETE FROM notifications WHERE customer_id IN (1, 2, 3);
DELETE FROM transactions WHERE account_id IN (1, 2, 3, 4);
DELETE FROM accounts WHERE customer_id IN (1, 2, 3);
DELETE FROM customers WHERE id IN (1, 2, 3);

-- Reset auto increment
ALTER TABLE customers AUTO_INCREMENT = 1;
ALTER TABLE accounts AUTO_INCREMENT = 1;
ALTER TABLE transactions AUTO_INCREMENT = 1;
ALTER TABLE notifications AUTO_INCREMENT = 1;
ALTER TABLE transfer_favorites AUTO_INCREMENT = 1;

-- =====================================================
-- INSERT 3 SAMPLE USERS
-- PIN for all users: 123456
-- Hash generated with: bcrypt.hash('123456', 10)
-- =====================================================

-- User 1: John Doe (Jakarta - Karyawan Swasta)
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040001',
    'john.doe@email.com',
    '081234567890',
    '$2a$10$O4lJe4qS3/UtaZRheZP6Pe0PN0CiaQC53r4SP6l.OB5ztUOuZ2B9.',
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

-- User 2: Sarah Wijaya (Bandung - Wiraswasta)
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040002',
    'sarah.wijaya@email.com',
    '081298765432',
    '$2a$10$O4lJe4qS3/UtaZRheZP6Pe0PN0CiaQC53r4SP6l.OB5ztUOuZ2B9.',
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

-- User 3: Budi Santoso (Surabaya - Profesional)
INSERT INTO customers (
    customer_id, email, phone, pin_hash, full_name, nik,
    birth_date, birth_place, gender, mother_maiden_name,
    address, province, city, district, village, postal_code,
    occupation, company_name, income_range, income_source, status
) VALUES (
    'CN202412040003',
    'budi.santoso@email.com',
    '081356789012',
    '$2a$10$O4lJe4qS3/UtaZRheZP6Pe0PN0CiaQC53r4SP6l.OB5ztUOuZ2B9.',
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

-- =====================================================
-- INSERT ACCOUNTS
-- =====================================================

-- Account for John Doe (1 account)
INSERT INTO accounts (account_number, customer_id, account_type, balance, status) 
VALUES ('5089001234567890', 1, 'xtra', 1500000.00, 'active');

-- Account for Sarah Wijaya (1 account)
INSERT INTO accounts (account_number, customer_id, account_type, balance, status) 
VALUES ('5089002345678901', 2, 'xtra', 5750000.00, 'active');

-- Accounts for Budi Santoso (2 accounts - Xtra + Deposito)
INSERT INTO accounts (account_number, customer_id, account_type, balance, status) 
VALUES ('5089003456789012', 3, 'xtra', 25000000.00, 'active');

INSERT INTO accounts (account_number, customer_id, account_type, balance, status) 
VALUES ('5089003456789013', 3, 'deposito', 100000000.00, 'active');

-- =====================================================
-- INSERT TRANSACTIONS
-- =====================================================

-- Transactions for John Doe (Account ID: 1)
INSERT INTO transactions (transaction_id, account_id, transaction_type, amount, balance_before, balance_after, description, status) VALUES 
('TRX20241201100001', 1, 'credit', 1000000.00, 0.00, 1000000.00, 'Setoran awal pembukaan rekening', 'success'),
('TRX20241202100002', 1, 'topup', 500000.00, 1000000.00, 1500000.00, 'Top Up via Virtual Account', 'success');

-- Transactions for Sarah Wijaya (Account ID: 2)
INSERT INTO transactions (transaction_id, account_id, transaction_type, amount, balance_before, balance_after, description, status) VALUES 
('TRX20241201100003', 2, 'credit', 5000000.00, 0.00, 5000000.00, 'Setoran awal pembukaan rekening', 'success'),
('TRX20241202100004', 2, 'topup', 1000000.00, 5000000.00, 6000000.00, 'Top Up via GoPay', 'success'),
('TRX20241203100005', 2, 'payment', 250000.00, 6000000.00, 5750000.00, 'Pembayaran PLN - 123456789012', 'success');

-- Transactions for Budi Santoso (Account ID: 3 & 4)
INSERT INTO transactions (transaction_id, account_id, transaction_type, amount, balance_before, balance_after, description, status) VALUES 
('TRX20241201100006', 3, 'credit', 50000000.00, 0.00, 50000000.00, 'Setoran awal pembukaan rekening', 'success'),
('TRX20241202100007', 3, 'transfer_out', 25000000.00, 50000000.00, 25000000.00, 'Transfer ke Deposito', 'success'),
('TRX20241202100008', 4, 'credit', 100000000.00, 0.00, 100000000.00, 'Pembukaan Deposito 12 Bulan - Bunga 5.5%', 'success');

-- =====================================================
-- INSERT NOTIFICATIONS
-- =====================================================

-- Notifications for John Doe
INSERT INTO notifications (customer_id, title, message, type, is_read) VALUES 
(1, 'Selamat Datang di CIMB Niaga', 'Hai John, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0012 3456 7890', 'info', TRUE),
(1, 'Top Up Berhasil', 'Top up sebesar Rp 500.000 ke rekening Anda berhasil.', 'transaction', TRUE),
(1, 'Promo Cashback 50%', 'Dapatkan cashback hingga 50% untuk transaksi di merchant pilihan. Berlaku hingga 31 Desember 2024.', 'promo', FALSE);

-- Notifications for Sarah Wijaya
INSERT INTO notifications (customer_id, title, message, type, is_read) VALUES 
(2, 'Selamat Datang di CIMB Niaga', 'Hai Sarah, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0023 4567 8901', 'info', TRUE),
(2, 'Pembayaran PLN Berhasil', 'Pembayaran PLN sebesar Rp 250.000 untuk ID Pelanggan 123456789012 berhasil.', 'transaction', TRUE),
(2, 'Gratis Transfer 25x', 'Nikmati gratis transfer antar bank 25x per bulan dengan CIMB Niaga Xtra.', 'promo', FALSE);

-- Notifications for Budi Santoso
INSERT INTO notifications (customer_id, title, message, type, is_read) VALUES 
(3, 'Selamat Datang di CIMB Niaga', 'Hai Budi, rekening CIMB Niaga Xtra Anda berhasil dibuat. Nomor rekening: 5089 0034 5678 9012', 'info', TRUE),
(3, 'Deposito Berhasil Dibuka', 'Deposito Digital sebesar Rp 100.000.000 dengan tenor 12 bulan dan bunga 5.5% p.a. berhasil dibuka.', 'transaction', TRUE),
(3, 'Tips Keamanan', 'Jangan pernah membagikan PIN atau OTP Anda kepada siapapun termasuk petugas bank.', 'security', FALSE),
(3, 'Investasi Reksa Dana', 'Mulai investasi reksa dana dari Rp 100.000. Dapatkan return hingga 15% per tahun.', 'promo', FALSE);

-- =====================================================
-- INSERT TRANSFER FAVORITES
-- =====================================================

INSERT INTO transfer_favorites (customer_id, account_number, account_name, bank_name, alias) VALUES
(1, '5089002345678901', 'Sarah Wijaya', 'CIMB Niaga', 'Sarah'),
(1, '5089003456789012', 'Budi Santoso', 'CIMB Niaga', 'Pak Budi'),
(2, '5089001234567890', 'John Doe', 'CIMB Niaga', 'John'),
(2, '5089003456789012', 'Budi Santoso', 'CIMB Niaga', 'Budi'),
(3, '5089001234567890', 'John Doe', 'CIMB Niaga', NULL),
(3, '5089002345678901', 'Sarah Wijaya', 'CIMB Niaga', 'Sarah W');

-- =====================================================
-- VERIFY DATA
-- =====================================================

SELECT '=== CUSTOMERS ===' AS '';
SELECT id, customer_id, full_name, phone, email, status FROM customers;

SELECT '=== ACCOUNTS ===' AS '';
SELECT a.id, a.account_number, a.account_type, a.balance, c.full_name 
FROM accounts a 
JOIN customers c ON a.customer_id = c.id;

SELECT '=== TRANSACTIONS COUNT ===' AS '';
SELECT c.full_name, COUNT(t.id) as total_transactions 
FROM customers c 
LEFT JOIN accounts a ON c.id = a.customer_id 
LEFT JOIN transactions t ON a.id = t.account_id 
GROUP BY c.id;

SELECT '=== NOTIFICATIONS COUNT ===' AS '';
SELECT c.full_name, COUNT(n.id) as total_notifications 
FROM customers c 
LEFT JOIN notifications n ON c.id = n.customer_id 
GROUP BY c.id;

SELECT '' AS '';
SELECT '✅ Seeding completed! 3 users with complete data have been added.' AS 'Status';
SELECT 'Login credentials - Phone: 081234567890 / 081298765432 / 081356789012, PIN: 123456' AS 'Info';
