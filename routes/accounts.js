const express = require('express');
const { Account, Transaction } = require('../models');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all accounts for current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const accounts = await Account.findByCustomerId(req.customer.id);
    
    const formattedAccounts = accounts.map(acc => ({
      id: acc.id,
      accountNumber: Account.formatAccountNumber(acc.account_number),
      accountNumberRaw: acc.account_number,
      accountType: acc.account_type,
      accountTypeName: getAccountTypeName(acc.account_type),
      balance: parseFloat(acc.balance),
      status: acc.status,
      createdAt: acc.created_at
    }));

    res.json({
      success: true,
      data: {
        accounts: formattedAccounts,
        totalBalance: formattedAccounts.reduce((sum, acc) => sum + acc.balance, 0)
      }
    });
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan daftar rekening'
    });
  }
});

// Get single account details
router.get('/:accountNumber', authMiddleware, async (req, res) => {
  try {
    const { accountNumber } = req.params;
    const cleanNumber = accountNumber.replace(/\s/g, '');
    
    const account = await Account.findByAccountNumber(cleanNumber);
    
    if (!account || account.customer_id !== req.customer.id) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tidak ditemukan'
      });
    }

    // Get recent transactions
    const recentTransactions = await Transaction.getRecentByAccountId(account.id, 5);

    res.json({
      success: true,
      data: {
        account: {
          id: account.id,
          accountNumber: Account.formatAccountNumber(account.account_number),
          accountType: account.account_type,
          accountTypeName: getAccountTypeName(account.account_type),
          balance: parseFloat(account.balance),
          status: account.status,
          createdAt: account.created_at
        },
        recentTransactions: recentTransactions.map(formatTransaction)
      }
    });
  } catch (error) {
    console.error('Get account error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan detail rekening'
    });
  }
});

// Get account transactions with pagination
router.get('/:accountNumber/transactions', authMiddleware, async (req, res) => {
  try {
    const { accountNumber } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const cleanNumber = accountNumber.replace(/\s/g, '');
    
    const account = await Account.findByAccountNumber(cleanNumber);
    
    if (!account || account.customer_id !== req.customer.id) {
      return res.status(404).json({
        success: false,
        message: 'Rekening tidak ditemukan'
      });
    }

    const result = await Transaction.getByAccountId(
      account.id,
      parseInt(page),
      parseInt(limit)
    );

    res.json({
      success: true,
      data: {
        transactions: result.transactions.map(formatTransaction),
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan riwayat transaksi'
    });
  }
});

// Get all transactions for customer
router.get('/all/transactions', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const result = await Transaction.getByCustomerId(
      req.customer.id,
      parseInt(page),
      parseInt(limit)
    );

    res.json({
      success: true,
      data: {
        transactions: result.transactions.map(formatTransaction),
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      }
    });
  } catch (error) {
    console.error('Get all transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mendapatkan riwayat transaksi'
    });
  }
});

// Helper functions
function getAccountTypeName(type) {
  const names = {
    xtra: 'CIMB Niaga Xtra',
    tabunganku: 'TabunganKu',
    junior: 'CIMB Junior',
    deposito: 'Deposito Digital'
  };
  return names[type] || type;
}

function formatTransaction(trx) {
  return {
    id: trx.id,
    transactionId: trx.transaction_id,
    type: trx.transaction_type,
    typeName: getTransactionTypeName(trx.transaction_type),
    amount: parseFloat(trx.amount),
    balanceBefore: parseFloat(trx.balance_before),
    balanceAfter: parseFloat(trx.balance_after),
    description: trx.description,
    referenceNumber: trx.reference_number,
    recipientAccount: trx.recipient_account,
    recipientName: trx.recipient_name,
    recipientBank: trx.recipient_bank,
    status: trx.status,
    createdAt: trx.created_at,
    isCredit: ['credit', 'transfer_in', 'topup'].includes(trx.transaction_type)
  };
}

function getTransactionTypeName(type) {
  const names = {
    credit: 'Setoran',
    debit: 'Penarikan',
    transfer_in: 'Transfer Masuk',
    transfer_out: 'Transfer Keluar',
    topup: 'Top Up',
    payment: 'Pembayaran'
  };
  return names[type] || type;
}

module.exports = router;
