const { pool } = require('../config/database');

class Transaction {
  // Generate unique transaction ID
  static generateTransactionId() {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `TRX${dateStr}${timestamp}${random}`;
  }

  // Create new transaction
  static async create(transactionData) {
    const transactionId = this.generateTransactionId();

    const [result] = await pool.query(
      `INSERT INTO transactions (
        transaction_id, account_id, transaction_type, amount,
        balance_before, balance_after, description, reference_number,
        recipient_account, recipient_name, recipient_bank, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        transactionId,
        transactionData.accountId,
        transactionData.transactionType,
        transactionData.amount,
        transactionData.balanceBefore,
        transactionData.balanceAfter,
        transactionData.description || null,
        transactionData.referenceNumber || null,
        transactionData.recipientAccount || null,
        transactionData.recipientName || null,
        transactionData.recipientBank || null,
        transactionData.status || 'success'
      ]
    );

    return {
      id: result.insertId,
      transactionId,
      ...transactionData
    };
  }

  // Find by ID
  static async findById(id) {
    const [rows] = await pool.query(
      'SELECT * FROM transactions WHERE id = ?',
      [id]
    );
    return rows[0] || null;
  }

  // Find by transaction ID
  static async findByTransactionId(transactionId) {
    const [rows] = await pool.query(
      'SELECT * FROM transactions WHERE transaction_id = ?',
      [transactionId]
    );
    return rows[0] || null;
  }

  // Get transactions by account ID with pagination
  static async getByAccountId(accountId, page = 1, limit = 10) {
    const offset = (page - 1) * limit;

    const [rows] = await pool.query(
      `SELECT * FROM transactions 
       WHERE account_id = ? 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [accountId, limit, offset]
    );

    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM transactions WHERE account_id = ?',
      [accountId]
    );

    return {
      transactions: rows,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  // Get all transactions for a customer (all accounts)
  static async getByCustomerId(customerId, page = 1, limit = 20) {
    const offset = (page - 1) * limit;

    const [rows] = await pool.query(
      `SELECT t.*, a.account_number 
       FROM transactions t
       JOIN accounts a ON t.account_id = a.id
       WHERE a.customer_id = ?
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [customerId, limit, offset]
    );

    const [countResult] = await pool.query(
      `SELECT COUNT(*) as total 
       FROM transactions t
       JOIN accounts a ON t.account_id = a.id
       WHERE a.customer_id = ?`,
      [customerId]
    );

    return {
      transactions: rows,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  // Get recent transactions
  static async getRecentByAccountId(accountId, limit = 5) {
    const [rows] = await pool.query(
      `SELECT * FROM transactions 
       WHERE account_id = ? 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [accountId, limit]
    );
    return rows;
  }

  // Get transaction summary for account
  static async getSummary(accountId, startDate, endDate) {
    const [rows] = await pool.query(
      `SELECT 
        transaction_type,
        COUNT(*) as count,
        SUM(amount) as total_amount
       FROM transactions 
       WHERE account_id = ? 
         AND created_at BETWEEN ? AND ?
         AND status = 'success'
       GROUP BY transaction_type`,
      [accountId, startDate, endDate]
    );
    return rows;
  }

  // Update transaction status
  static async updateStatus(transactionId, status) {
    await pool.query(
      'UPDATE transactions SET status = ? WHERE transaction_id = ?',
      [status, transactionId]
    );
    return true;
  }
}

module.exports = Transaction;
