
const pool = require("../../config/db");
const razorpay = require("../../config/razorpay");

const crypto = require("crypto");

// Generate a unique wallet number
const generateWalletNumber = () => {
    const randomNumber = crypto.randomInt(
        100000000000,
        999999999999
    );

    return `BP${randomNumber}`;
};

// Create wallet for a user
const createWallet = async (connection, userId) => {
    let attempts = 0;
    const maxAttempts = 5;

    while (attempts < maxAttempts) {
        const walletNumber = generateWalletNumber();

        try {
            const [result] = await connection.execute(
                `INSERT INTO wallets (user_id, wallet_number)
                 VALUES (?, ?)`,
                [userId, walletNumber]
            );

            return {
                wallet_id: result.insertId,
                user_id: userId,
                wallet_number: walletNumber,
                balance: "0.00",
                currency: "INR",
                status: "active"
            };

        } catch (error) {
            // Retry only if the wallet number already exists.
            if (
                error.code === "ER_DUP_ENTRY" &&
                error.message.includes("wallet_number") &&
                attempts < maxAttempts - 1
            ) {
                attempts++;
                continue;
            }

            throw error;
        }
    }

    throw new Error("Unable to generate a unique wallet number");
};

// Get wallet using user ID
const getWalletByUserId = async (userId) => {
    const pool = require("../../config/db");

    const [rows] = await pool.execute(
        `SELECT wallet_id, user_id, wallet_number,
                balance, currency, status, created_at
         FROM wallets
         WHERE user_id = ?`,
        [userId]
    );

    return rows[0] || null;
};


const updateChildWalletStatus = async (parentId, childId, status) => {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Check parent-child relationship
        const [relationships] = await connection.execute(
            `SELECT relationship_id
             FROM parent_child
             WHERE parent_id = ? AND child_id = ?`,
            [parentId, childId]
        );

        if (relationships.length === 0) {
            throw new Error("CHILD_NOT_LINKED");
        }

        // Lock child's wallet
        const [wallets] = await connection.execute(
            `SELECT wallet_id, status
             FROM wallets
             WHERE user_id = ?
             FOR UPDATE`,
            [childId]
        );

        if (wallets.length === 0) {
            throw new Error("WALLET_NOT_FOUND");
        }

        if (wallets[0].status === status) {
            throw new Error("WALLET_ALREADY_IN_STATUS");
        }

        await connection.execute(
            `UPDATE wallets
             SET status = ?
             WHERE user_id = ?`,
            [status, childId]
        );

        await connection.commit();

        return {
            child_id: childId,
            wallet_status: status
        };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const transferMoney = async (parentId, childId, amount, description) => {
    const pool = require("../../config/db");
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Verify that the child is linked to this parent
        const [relationship] = await connection.execute(
            `SELECT relationship_id
             FROM parent_child
             WHERE parent_id = ? AND child_id = ?`,
            [parentId, childId]
        );

        if (relationship.length === 0) {
            throw new Error("CHILD_NOT_LINKED");
        }

        // 2. Lock both wallets in a consistent order
        const [wallets] = await connection.execute(
            `SELECT wallet_id, user_id, balance, status
             FROM wallets
             WHERE user_id IN (?, ?)
             ORDER BY wallet_id
             FOR UPDATE`,
            [parentId, childId]
        );

        const parentWallet = wallets.find(
            wallet => wallet.user_id === parentId
        );

        const childWallet = wallets.find(
            wallet => wallet.user_id === childId
        );

        if (!parentWallet || !childWallet) {
            throw new Error("WALLET_NOT_FOUND");
        }

        // 3. Check wallet statuses
        if (parentWallet.status !== "active") {
            throw new Error("PARENT_WALLET_FROZEN");
        }

        if (childWallet.status !== "active") {
            throw new Error("CHILD_WALLET_FROZEN");
        }

        // 4. Deduct money from parent wallet
        const [debitResult] = await connection.execute(
            `UPDATE wallets
             SET balance = balance - ?
             WHERE wallet_id = ?
             AND balance >= ?`,
            [amount, parentWallet.wallet_id, amount]
        );

        if (debitResult.affectedRows !== 1) {
            throw new Error("INSUFFICIENT_BALANCE");
        }

        // 5. Credit child wallet
        await connection.execute(
            `UPDATE wallets
             SET balance = balance + ?
             WHERE wallet_id = ?`,
            [amount, childWallet.wallet_id]
        );

        // 6. Record transaction
        const [transactionResult] = await connection.execute(
            `INSERT INTO wallet_transactions
             (sender_wallet_id, receiver_wallet_id,
              amount, transaction_type, status, description)
             VALUES (?, ?, ?, 'transfer', 'completed', ?)`,
            [
                parentWallet.wallet_id,
                childWallet.wallet_id,
                amount,
                description || "Parent to child transfer"
            ]
        );

        await connection.commit();

        return {
            transaction_id: transactionResult.insertId,
            sender_wallet_id: parentWallet.wallet_id,
            receiver_wallet_id: childWallet.wallet_id,
            amount,
            status: "completed"
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


const createTopupOrder = async (userId, amount) => {
    const [wallets] = await pool.execute(
        `SELECT wallet_id, status
         FROM wallets
         WHERE user_id = ?`,
        [userId]
    );

    if (wallets.length === 0) {
        throw new Error("WALLET_NOT_FOUND");
    }

    const wallet = wallets[0];

    if (wallet.status !== "active") {
        throw new Error("WALLET_FROZEN");
    }

    // Convert rupees to paise without floating-point rounding
    const [rupees, paise = ""] = amount.split(".");
    const amountInPaise =
        Number(rupees) * 100 +
        Number(paise.padEnd(2, "0"));

    const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: `bp_${userId}_${Date.now()}`,
        notes: {
            user_id: String(userId),
            wallet_id: String(wallet.wallet_id)
        }
    });

    await pool.execute(
        `INSERT INTO wallet_topups
         (user_id, wallet_id, razorpay_order_id, amount, currency, status)
         VALUES (?, ?, ?, ?, 'INR', 'created')`,
        [
            userId,
            wallet.wallet_id,
            order.id,
            amount
        ]
    );

    return {
        topup_order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        razorpay_key_id: process.env.RAZORPAY_KEY_ID
    };
};

const verifyTopupPayment = async (
    userId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
) => {
    const pool = require("../../config/db");

    // 1. Verify Razorpay payment signature
    const generatedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest("hex");

    const signatureBuffer = Buffer.from(
        generatedSignature,
        "hex"
    );

    const receivedSignatureBuffer = Buffer.from(
        razorpaySignature,
        "hex"
    );

    if (
        signatureBuffer.length !== receivedSignatureBuffer.length ||
        !crypto.timingSafeEqual(
            signatureBuffer,
            receivedSignatureBuffer
        )
    ) {
        throw new Error("INVALID_PAYMENT_SIGNATURE");
    }

    // 2. Verify payment status directly with Razorpay
    const payment = await razorpay.payments.fetch(
        razorpayPaymentId
    );

    if (
        payment.order_id !== razorpayOrderId ||
        payment.status !== "captured"
    ) {
        throw new Error("PAYMENT_NOT_CAPTURED");
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // 3. Lock the top-up record
        const [topups] = await connection.execute(
            `SELECT topup_id, wallet_id, amount, status,
                    razorpay_payment_id
             FROM wallet_topups
             WHERE razorpay_order_id = ?
             AND user_id = ?
             FOR UPDATE`,
            [razorpayOrderId, userId]
        );

        if (topups.length === 0) {
            throw new Error("TOPUP_NOT_FOUND");
        }

        const topup = topups[0];

        // 4. Prevent duplicate wallet credit
        if (topup.status === "paid") {
            throw new Error("PAYMENT_ALREADY_PROCESSED");
        }

        // 5. Verify amount
        const expectedAmountInPaise =
            Math.round(Number(topup.amount) * 100);

        if (payment.amount !== expectedAmountInPaise) {
            throw new Error("PAYMENT_AMOUNT_MISMATCH");
        }

        if (payment.currency !== "INR") {
            throw new Error("PAYMENT_CURRENCY_MISMATCH");
        }

        if (topup.status !== "created") {
            throw new Error("INVALID_TOPUP_STATUS");
        }

        // 6. Credit parent wallet
        const [walletResult] = await connection.execute(
            `UPDATE wallets
             SET balance = balance + ?
             WHERE wallet_id = ?
             AND user_id = ?`,
            [
                topup.amount,
                topup.wallet_id,
                userId
            ]
        );

        if (walletResult.affectedRows !== 1) {
            throw new Error("WALLET_NOT_FOUND");
        }

        // 7. Update top-up record
        await connection.execute(
            `UPDATE wallet_topups
             SET status = 'paid',
                 razorpay_payment_id = ?
             WHERE topup_id = ?`,
            [
                razorpayPaymentId,
                topup.topup_id
            ]
        );

        await connection.commit();

        return {
            topup_id: topup.topup_id,
            amount: topup.amount,
            status: "paid"
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


const getTransactionHistory = async (userId) => {
    const [wallets] = await pool.execute(
        `SELECT wallet_id
         FROM wallets
         WHERE user_id = ?`,
        [userId]
    );

    if (wallets.length === 0) {
        throw new Error("WALLET_NOT_FOUND");
    }

    const walletId = wallets[0].wallet_id;

    const [transactions] = await pool.execute(
        `SELECT *
         FROM (
             SELECT
                 topup_id AS transaction_id,
                 'wallet_topup' AS transaction_type,
                 'credit' AS direction,
                 amount,
                 currency,
                 status,
                 'Money added to wallet' AS description,
                 created_at
             FROM wallet_topups
             WHERE wallet_id = ?
             AND status = 'paid'

             UNION ALL

             SELECT
                 transaction_id,
                 'transfer' AS transaction_type,
                 CASE
                     WHEN sender_wallet_id = ? THEN 'debit'
                     ELSE 'credit'
                 END AS direction,
                 amount,
                 'INR' AS currency,
                 status,
                 description,
                 created_at
             FROM wallet_transactions
             WHERE sender_wallet_id = ?
                OR receiver_wallet_id = ?
         ) AS wallet_history
         ORDER BY created_at DESC
         LIMIT 50`,
        [walletId, walletId, walletId, walletId]
    );

    return transactions;
};


module.exports = {
    createWallet,
    getWalletByUserId,
    transferMoney,
    createTopupOrder,
    verifyTopupPayment,
    transferMoney,
    getTransactionHistory,
    updateChildWalletStatus
};
