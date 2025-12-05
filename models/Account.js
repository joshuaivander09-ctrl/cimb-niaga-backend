const { pool } = require('../config/database');

class Account {
  // Generate unique account number
  static generateAccountNumber() {
    // CIMB Niaga format: 5089 XXXX XXXX XXXX
    const prefix = '5089';
    const part1 = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const part2 = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const part3 = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${part1}${part2}${part3}`;
  }

  // Create new account
  static async create(customerId, accountType) {
    let accountNumber;
    let attempts = 0;
    const maxAttempts = 10;

    // Ensure unique account number
    while (attempts < maxAttempts) {
      accountNumber = this.generateAccountNumber();
      const exists = await this.findByAccountNumber(accountNumber);
      if (!exists) break;
      attempts++;
    }

    if (attempts >= maxAttempts) {
      throw new Error('Failed to generate unique account number');
    }

    const [result] = await pool.query(
      `INSERT INTO accounts (account_number, customer_id, account_type, balance, status)
       VALUES (?, ?, ?, 0.00, 'active')`,
      [accountNumber, customerId, accountType]
    );

    return {
      id: result.insertId,
      accountNumber,
      accountType,
      balance: 0
    };
  }

  // Find by ID
  static async findById(id) {
    const [rows] = await pool.query(
      'SELECT * FROM accounts WHERE id = ?',
      [id]
    );
    return rows[0] || null;
  }

  // Find by account number
  static async findByAccountNumber(accountNumber) {
    const [rows] = await pool.query(
      'SELECT * FROM accounts WHERE account_number = ?',
      [accountNumber]
    );
    return rows[0] || null;
  }

  // Find all accounts by customer ID
  static async findByCustomerId(customerId) {
    const [rows] = await pool.query(
      'SELECT * FROM accounts WHERE customer_id = ? ORDER BY created_at DESC',
      [customerId]
    );
    return rows;
  }

  // Get account with customer details
  static async getAccountWithCustomer(accountNumber) {
    const [rows] = await pool.query(
      `SELECT a.*, c.full_name, c.customer_id as cust_id
       FROM accounts a
       JOIN customers c ON a.customer_id = c.id
       WHERE a.account_number = ?`,
      [accountNumber]
    );
    return rows[0] || null;
  }

  // Update balance
  static async updateBalance(accountId, newBalance) {
    await pool.query(
      'UPDATE accounts SET balance = ? WHERE id = ?',
      [newBalance, accountId]
    );
    return true;
  }

  // Get total balance for customer
  static async getTotalBalance(customerId) {
    const [rows] = await pool.query(
      'SELECT SUM(balance) as total FROM accounts WHERE customer_id = ? AND status = "active"',
      [customerId]
    );
    return parseFloat(rows[0].total) || 0;
  }

  // Update account status
  static async updateStatus(accountId, status) {
    await pool.query(
      'UPDATE accounts SET status = ? WHERE id = ?',
      [status, accountId]
    );
    return true;
  }

  // Format account number for display (with spaces)
  static formatAccountNumber(accountNumber) {
    return accountNumber.replace(/(.{4})/g, '$1 ').trim();
  }
}

module.exports = Account;
