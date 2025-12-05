const express = require('express');
const { body, validationResult } = require('express-validator');
const { Account, Transaction, Customer } = require('../models');
const { authMiddleware } = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

// Transfer to CIMB Niaga account
router.post('/transfer', authMiddleware, [
  body('fromAccountNumber').notEmpty().withMessage('Rekening asal harus diisi'),
  body('toAccountNumber').notEmpty().withMessage('Rekening tujuan harus diisi'),
  body('amount').isFloat({ min: 10000 }).withMessage('Minimal transfer Rp 10.000'),
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit'),
  body('description').optional().isLength({ max: 100 }),
], async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { fromAccountNumber, toAccountNumber, amount, pin, description } = req.body;
    const transferAmount = parseFloat(amount);

    // Verify PIN
    const pinValid = await Customer.verifyPin(req.customer.id, pin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'PIN salah'
      });
    }

    const fromClean = fromAccountNumber.replace(/\s/g, '');
    const toClean = toAccountNumber.replace(/\s/g, '');

    // Check if same account
    if (fromClean === toClean) {
      return res.status(400).json({
        success: false,
        message: 'Tidak dapat transfer ke rekening yang sama'
      });
    }

    // Get source account
    const fromAccount = await Account.findByAccountNumber(fromClean);
    if (!fromAccount || fromAccount.customer_id !== req.customer.id) {
      return res.status(404).json({
        success: false,
        message: 'Rekening asal tidak ditemukan'
      });
    }

    // Check balance
    if (parseFloat(fromAccount.balance) < transferAmount) {
      return res.status(400).json({
        success: false,
        message: 'Saldo tidak mencukupi'
      });
    }

    // Get destination account
    const toAccount = await Account.getAccountWithCustomer(toClean);
    if (!toAccount) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tujuan tidak ditemukan'
      });
    }

    // Start transaction
    await connection.beginTransaction();

    try {
      const fromBalanceBefore = parseFloat(fromAccount.balance);
      const fromBalanceAfter = fromBalanceBefore - transferAmount;
      const toBalanceBefore = parseFloat(toAccount.balance);
      const toBalanceAfter = toBalanceBefore + transferAmount;

      // Update balances
      await connection.query(
        'UPDATE accounts SET balance = ? WHERE id = ?',
        [fromBalanceAfter, fromAccount.id]
      );

      await connection.query(
        'UPDATE accounts SET balance = ? WHERE id = ?',
        [toBalanceAfter, toAccount.id]
      );

      // Create transaction records
      const outTransaction = await Transaction.create({
        accountId: fromAccount.id,
        transactionType: 'transfer_out',
        amount: transferAmount,
        balanceBefore: fromBalanceBefore,
        balanceAfter: fromBalanceAfter,
        description: description || `Transfer ke ${Account.formatAccountNumber(toClean)}`,
        recipientAccount: toClean,
        recipientName: toAccount.full_name,
        recipientBank: 'CIMB Niaga',
        status: 'success'
      });

      await Transaction.create({
        accountId: toAccount.id,
        transactionType: 'transfer_in',
        amount: transferAmount,
        balanceBefore: toBalanceBefore,
        balanceAfter: toBalanceAfter,
        description: description || `Transfer dari ${Account.formatAccountNumber(fromClean)}`,
        referenceNumber: outTransaction.transactionId,
        status: 'success'
      });

      await connection.commit();

      // Create notification for sender
      await pool.query(
        `INSERT INTO notifications (customer_id, title, message, type) VALUES (?, ?, ?, ?)`,
        [
          req.customer.id,
          'Transfer Berhasil',
          `Transfer Rp ${transferAmount.toLocaleString('id-ID')} ke ${toAccount.full_name} berhasil`,
          'transaction'
        ]
      );

      res.json({
        success: true,
        message: 'Transfer berhasil',
        data: {
          transactionId: outTransaction.transactionId,
          amount: transferAmount,
          recipientName: toAccount.full_name,
          recipientAccount: Account.formatAccountNumber(toClean),
          newBalance: fromBalanceAfter,
          timestamp: new Date()
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Transfer error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan transfer'
    });
  } finally {
    connection.release();
  }
});

// Top up (add balance - for testing)
router.post('/topup', authMiddleware, [
  body('accountNumber').notEmpty().withMessage('Nomor rekening harus diisi'),
  body('amount').isFloat({ min: 10000 }).withMessage('Minimal top up Rp 10.000'),
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { accountNumber, amount, pin, source = 'Virtual Account' } = req.body;
    const topupAmount = parseFloat(amount);

    // Verify PIN
    const pinValid = await Customer.verifyPin(req.customer.id, pin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'PIN salah'
      });
    }

    const cleanNumber = accountNumber.replace(/\s/g, '');
    const account = await Account.findByAccountNumber(cleanNumber);

    if (!account || account.customer_id !== req.customer.id) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tidak ditemukan'
      });
    }

    const balanceBefore = parseFloat(account.balance);
    const balanceAfter = balanceBefore + topupAmount;

    // Update balance
    await Account.updateBalance(account.id, balanceAfter);

    // Create transaction
    const transaction = await Transaction.create({
      accountId: account.id,
      transactionType: 'topup',
      amount: topupAmount,
      balanceBefore,
      balanceAfter,
      description: `Top Up via ${source}`,
      status: 'success'
    });

    // Create notification
    await pool.query(
      `INSERT INTO notifications (customer_id, title, message, type) VALUES (?, ?, ?, ?)`,
      [
        req.customer.id,
        'Top Up Berhasil',
        `Top up Rp ${topupAmount.toLocaleString('id-ID')} berhasil. Saldo Anda sekarang Rp ${balanceAfter.toLocaleString('id-ID')}`,
        'transaction'
      ]
    );

    res.json({
      success: true,
      message: 'Top up berhasil',
      data: {
        transactionId: transaction.transactionId,
        amount: topupAmount,
        newBalance: balanceAfter,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Top up error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan top up'
    });
  }
});

// Payment (bill payment simulation)
router.post('/payment', authMiddleware, [
  body('accountNumber').notEmpty().withMessage('Nomor rekening harus diisi'),
  body('amount').isFloat({ min: 1000 }).withMessage('Jumlah pembayaran tidak valid'),
  body('billType').notEmpty().withMessage('Jenis tagihan harus diisi'),
  body('billNumber').notEmpty().withMessage('Nomor tagihan harus diisi'),
  body('pin').isLength({ min: 6, max: 6 }).isNumeric().withMessage('PIN harus 6 digit'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg
      });
    }

    const { accountNumber, amount, billType, billNumber, pin } = req.body;
    const paymentAmount = parseFloat(amount);

    // Verify PIN
    const pinValid = await Customer.verifyPin(req.customer.id, pin);
    if (!pinValid) {
      return res.status(401).json({
        success: false,
        message: 'PIN salah'
      });
    }

    const cleanNumber = accountNumber.replace(/\s/g, '');
    const account = await Account.findByAccountNumber(cleanNumber);

    if (!account || account.customer_id !== req.customer.id) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tidak ditemukan'
      });
    }

    const balanceBefore = parseFloat(account.balance);
    
    if (balanceBefore < paymentAmount) {
      return res.status(400).json({
        success: false,
        message: 'Saldo tidak mencukupi'
      });
    }

    const balanceAfter = balanceBefore - paymentAmount;

    // Update balance
    await Account.updateBalance(account.id, balanceAfter);

    // Create transaction
    const transaction = await Transaction.create({
      accountId: account.id,
      transactionType: 'payment',
      amount: paymentAmount,
      balanceBefore,
      balanceAfter,
      description: `Pembayaran ${billType} - ${billNumber}`,
      referenceNumber: billNumber,
      status: 'success'
    });

    res.json({
      success: true,
      message: 'Pembayaran berhasil',
      data: {
        transactionId: transaction.transactionId,
        billType,
        billNumber,
        amount: paymentAmount,
        newBalance: balanceAfter,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal melakukan pembayaran'
    });
  }
});

// Check account for transfer
router.post('/check-account', authMiddleware, [
  body('accountNumber').notEmpty().withMessage('Nomor rekening harus diisi'),
], async (req, res) => {
  try {
    const { accountNumber } = req.body;
    const cleanNumber = accountNumber.replace(/\s/g, '');

    const account = await Account.getAccountWithCustomer(cleanNumber);

    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tidak ditemukan'
      });
    }

    res.json({
      success: true,
      data: {
        accountNumber: Account.formatAccountNumber(cleanNumber),
        accountName: account.full_name,
        bank: 'CIMB Niaga'
      }
    });
  } catch (error) {
    console.error('Check account error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memeriksa rekening'
    });
  }
});

module.exports = router;
