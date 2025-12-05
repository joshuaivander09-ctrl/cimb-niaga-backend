const { pool } = require('../config/database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

class Customer {
  // Generate unique customer ID
  static generateCustomerId() {
    const prefix = 'CN';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${timestamp}${random}`;
  }

  // Check if email exists
  static async emailExists(email) {
    const [rows] = await pool.query(
      'SELECT id FROM customers WHERE email = ?',
      [email]
    );
    return rows.length > 0;
  }

  // Check if phone exists
  static async phoneExists(phone) {
    const [rows] = await pool.query(
      'SELECT id FROM customers WHERE phone = ?',
      [phone]
    );
    return rows.length > 0;
  }

  // Check if NIK exists
  static async nikExists(nik) {
    const [rows] = await pool.query(
      'SELECT id FROM customers WHERE nik = ?',
      [nik]
    );
    return rows.length > 0;
  }

  // Create new customer
  static async create(customerData) {
    const customerId = this.generateCustomerId();
    const pinHash = await bcrypt.hash(customerData.pin, 10);

    const [result] = await pool.query(
      `INSERT INTO customers (
        customer_id, email, phone, pin_hash, full_name, nik, 
        birth_date, birth_place, gender, mother_maiden_name,
        address, province, city, district, village, postal_code,
        occupation, company_name, income_range, income_source,
        ktp_photo_url, selfie_photo_url, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        customerId,
        customerData.email,
        customerData.phone,
        pinHash,
        customerData.fullName,
        customerData.nik,
        customerData.birthDate,
        customerData.birthPlace,
        customerData.gender,
        customerData.motherMaidenName,
        customerData.address,
        customerData.province,
        customerData.city,
        customerData.district,
        customerData.village,
        customerData.postalCode,
        customerData.occupation || null,
        customerData.companyName || null,
        customerData.incomeRange || null,
        customerData.incomeSource || null,
        customerData.ktpPhotoUrl || null,
        customerData.selfiePhotoUrl || null
      ]
    );

    return { id: result.insertId, customerId };
  }

  // Find by ID
  static async findById(id) {
    const [rows] = await pool.query(
      'SELECT * FROM customers WHERE id = ?',
      [id]
    );
    return rows[0] || null;
  }

  // Find by customer ID
  static async findByCustomerId(customerId) {
    const [rows] = await pool.query(
      'SELECT * FROM customers WHERE customer_id = ?',
      [customerId]
    );
    return rows[0] || null;
  }

  // Find by phone
  static async findByPhone(phone) {
    const [rows] = await pool.query(
      'SELECT * FROM customers WHERE phone = ?',
      [phone]
    );
    return rows[0] || null;
  }

  // Find by email
  static async findByEmail(email) {
    const [rows] = await pool.query(
      'SELECT * FROM customers WHERE email = ?',
      [email]
    );
    return rows[0] || null;
  }

  // Verify PIN
  static async verifyPin(customerId, pin) {
    const customer = await this.findById(customerId);
    if (!customer) return false;
    return bcrypt.compare(pin, customer.pin_hash);
  }

  // Update customer
  static async update(id, updateData) {
    const fields = [];
    const values = [];

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined) {
        // Convert camelCase to snake_case
        const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
        fields.push(`${snakeKey} = ?`);
        values.push(value);
      }
    }

    if (fields.length === 0) return false;

    values.push(id);
    await pool.query(
      `UPDATE customers SET ${fields.join(', ')} WHERE id = ?`,
      values
    );

    return true;
  }

  // Update PIN
  static async updatePin(id, newPin) {
    const pinHash = await bcrypt.hash(newPin, 10);
    await pool.query(
      'UPDATE customers SET pin_hash = ? WHERE id = ?',
      [pinHash, id]
    );
    return true;
  }
}

module.exports = Customer;
