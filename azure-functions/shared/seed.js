"use strict";

import { hashPassword } from "./auth.js";

const CUSTOMER_PROFILES = [
  { name: "Rahul Sharma", mobile: "9876543210", status: "ACTIVE", initialBalance: 25000 },
  { name: "Ananya Deshmukh", mobile: "9823011223", status: "ACTIVE", initialBalance: 42000 },
  { name: "Vikram Kulkarni", mobile: "9765400112", status: "FROZEN", initialBalance: 18500 },
  { name: "Sneha Patil", mobile: "9890123456", status: "ACTIVE", initialBalance: 64200 },
  { name: "Arjun Verma", mobile: "9811223344", status: "ACTIVE", initialBalance: 12750 },
  { name: "Meera Joshi", mobile: "9766554433", status: "FROZEN", initialBalance: 9300 },
  { name: "Rohan Mehta", mobile: "9822334455", status: "CLOSED", initialBalance: 0 },
  { name: "Kavita Iyer", mobile: "9845098450", status: "ACTIVE", initialBalance: 51000 },
  { name: "Siddharth Rao", mobile: "9880112233", status: "ACTIVE", initialBalance: 31400 },
  { name: "Pooja Gupta", mobile: "9810981098", status: "ACTIVE", initialBalance: 27900 },
  { name: "Nikhil Bansal", mobile: "9711223344", status: "ACTIVE", initialBalance: 15600 },
  { name: "Divya Krishnan", mobile: "9840123456", status: "ACTIVE", initialBalance: 47800 },
];

const DEPOSIT_NOTES = [
  "UPI Transfer Received",
  "Salary Credit",
  "Cash Deposit at Branch",
  "NEFT Credit",
  "Freelance Payment",
  "Refund Credited",
  "IMPS Inward Transfer",
  "Dividend Credit",
];

const WITHDRAW_NOTES = [
  "ATM Cash Withdrawal",
  "UPI Merchant Payment",
  "Electricity Bill Auto-Debit",
  "Grocery Store POS",
  "Mobile Recharge",
  "Online Shopping",
  "Rent Transfer",
  "Dining & Cafe",
];

export function buildSeedDataset() {
  const baseTime = new Date("2026-06-01T09:00:00.000Z").getTime();
  const defaultUserHash = hashPassword("user123");
  const adminHash = hashPassword("admin123");

  const users = [
    {
      id: "usr-admin-1",
      name: "Priya Nair (Admin)",
      mobile: "9999999999",
      passwordHash: adminHash,
      role: "admin",
      createdAt: new Date(baseTime).toISOString(),
    },
  ];

  const accounts = [];
  const transactions = [];
  let txnCounter = 1;

  CUSTOMER_PROFILES.forEach((profile, index) => {
    const userId = `usr-${index + 1}`;
    const accountId = `acc-${index + 1}`;
    const accountNumber = `BANK-${100001 + index}`;
    const createdAt = new Date(baseTime + index * 3600_000).toISOString();

    users.push({
      id: userId,
      name: profile.name,
      mobile: profile.mobile,
      passwordHash: defaultUserHash,
      role: "user",
      createdAt,
    });

    let runningBalance = index === 0 ? 15000 : profile.initialBalance;

    if (index === 0) {
      transactions.push({
        id: `txn-${txnCounter}`,
        transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
        accountId,
        accountNumber,
        holderName: profile.name,
        mobile: profile.mobile,
        type: "DEPOSIT",
        amount: runningBalance,
        balanceAfter: runningBalance,
        note: "Opening Account Deposit",
        createdAt: new Date(baseTime + 86400_000).toISOString(),
      });
      txnCounter += 1;

      for (let i = 1; i < 200; i += 1) {
        const isDeposit = i % 3 === 0 || runningBalance < 4000;
        const rawAmount = ((i * 173) % 18 + 2) * 150;
        const amount = isDeposit
          ? rawAmount
          : Math.min(rawAmount, Math.max(200, runningBalance - 500));

        runningBalance = isDeposit
          ? runningBalance + amount
          : runningBalance - amount;

        const noteList = isDeposit ? DEPOSIT_NOTES : WITHDRAW_NOTES;
        transactions.push({
          id: `txn-${txnCounter}`,
          transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
          accountId,
          accountNumber,
          holderName: profile.name,
          mobile: profile.mobile,
          type: isDeposit ? "DEPOSIT" : "WITHDRAW",
          amount,
          balanceAfter: runningBalance,
          note: noteList[i % noteList.length],
          createdAt: new Date(baseTime + 86400_000 + i * 1800_000).toISOString(),
        });
        txnCounter += 1;
      }
    } else if (profile.status === "CLOSED") {
      transactions.push({
        id: `txn-${txnCounter}`,
        transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
        accountId,
        accountNumber,
        holderName: profile.name,
        mobile: profile.mobile,
        type: "DEPOSIT",
        amount: 5000,
        balanceAfter: 5000,
        note: "Initial Deposit",
        createdAt: new Date(baseTime + (index + 1) * 7200_000).toISOString(),
      });
      txnCounter += 1;

      transactions.push({
        id: `txn-${txnCounter}`,
        transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
        accountId,
        accountNumber,
        holderName: profile.name,
        mobile: profile.mobile,
        type: "WITHDRAW",
        amount: 5000,
        balanceAfter: 0,
        note: "Final Settlement Before Closure",
        createdAt: new Date(baseTime + (index + 1) * 7200_000 + 3600_000).toISOString(),
      });
      txnCounter += 1;
      runningBalance = 0;
    } else {
      transactions.push({
        id: `txn-${txnCounter}`,
        transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
        accountId,
        accountNumber,
        holderName: profile.name,
        mobile: profile.mobile,
        type: "DEPOSIT",
        amount: profile.initialBalance + 2500,
        balanceAfter: profile.initialBalance + 2500,
        note: DEPOSIT_NOTES[index % DEPOSIT_NOTES.length],
        createdAt: new Date(baseTime + (index + 1) * 7200_000).toISOString(),
      });
      txnCounter += 1;

      transactions.push({
        id: `txn-${txnCounter}`,
        transactionId: `TXN-202606-${String(txnCounter).padStart(6, "0")}`,
        accountId,
        accountNumber,
        holderName: profile.name,
        mobile: profile.mobile,
        type: "WITHDRAW",
        amount: 2500,
        balanceAfter: profile.initialBalance,
        note: WITHDRAW_NOTES[index % WITHDRAW_NOTES.length],
        createdAt: new Date(baseTime + (index + 1) * 7200_000 + 3600_000).toISOString(),
      });
      txnCounter += 1;
    }

    accounts.push({
      id: accountId,
      accountNumber,
      userId,
      holderName: profile.name,
      mobile: profile.mobile,
      balance: runningBalance,
      status: profile.status,
      idProofUrl: null,
      idProofName: null,
      idProofType: null,
      createdAt,
      updatedAt: createdAt,
    });
  });

  return { users, accounts, transactions };
}
