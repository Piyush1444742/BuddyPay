
const pool = require("../../config/db");

// 1. Child creates a money request
const createMoneyRequest = async (childId, amount, description) => {
    // Find the child's linked parent
        // Validate amount at service level
    const numericAmount = Number(amount);

    if (
        typeof amount !== "string" ||
        !/^\d+(\.\d{1,2})?$/.test(amount) ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0 ||
        numericAmount > 50000
    ) {
        throw new Error("INVALID_AMOUNT");
    }
    
    const [relationships] = await pool.execute(
        `SELECT parent_id
         FROM parent_child
         WHERE child_id = ?`,
        [childId]
    );

    if (relationships.length === 0) {
        throw new Error("PARENT_NOT_FOUND");
    }

    const parentId = relationships[0].parent_id;

    const [result] = await pool.execute(
        `INSERT INTO money_requests
         (child_id, parent_id, amount, description, status)
         VALUES (?, ?, ?, ?, 'pending')`,
        [
            childId,
            parentId,
            amount,
            description || "Money request"
        ]
    );

    return {
        request_id: result.insertId,
        child_id: childId,
        parent_id: parentId,
        amount,
        status: "pending"
    };
};

// 2. Parent views money requests
const getParentRequests = async (parentId) => {
    const [requests] = await pool.execute(
        `SELECT
            mr.request_id,
            mr.child_id,
            mr.amount,
            mr.description,
            mr.status,
            mr.created_at,
            u.first_name,
            u.middle_name,
            u.last_name
         FROM money_requests mr
         JOIN users u ON mr.child_id = u.user_id
         WHERE mr.parent_id = ?
         ORDER BY mr.created_at DESC`,
        [parentId]
    );

    return requests;
};

// 3. Parent approves or rejects a request
const respondToMoneyRequest = async (
    parentId,
    requestId,
    action
) => {
    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        // Lock request to prevent duplicate approval
        const [requests] = await connection.execute(
            `SELECT *
             FROM money_requests
             WHERE request_id = ?
             AND parent_id = ?
             FOR UPDATE`,
            [requestId, parentId]
        );

        if (requests.length === 0) {
            throw new Error("REQUEST_NOT_FOUND");
        }

        const request = requests[0];

        if (request.status !== "pending") {
            throw new Error("REQUEST_ALREADY_PROCESSED");
        }

        // Reject request
        if (action === "reject") {
            await connection.execute(
                `UPDATE money_requests
                 SET status = 'rejected'
                 WHERE request_id = ?`,
                [requestId]
            );

            await connection.commit();

            return {
                request_id: requestId,
                status: "rejected"
            };
        }

        // Verify parent-child relationship
        const [relationships] = await connection.execute(
            `SELECT relationship_id
             FROM parent_child
             WHERE parent_id = ? AND child_id = ?`,
            [parentId, request.child_id]
        );

        if (relationships.length === 0) {
            throw new Error("CHILD_NOT_LINKED");
        }

        // Lock both wallets
        const [wallets] = await connection.execute(
            `SELECT wallet_id, user_id, balance, status
             FROM wallets
             WHERE user_id IN (?, ?)
             ORDER BY wallet_id
             FOR UPDATE`,
            [parentId, request.child_id]
        );

        const parentWallet = wallets.find(
            wallet => wallet.user_id === parentId
        );

        const childWallet = wallets.find(
            wallet => wallet.user_id === request.child_id
        );

        if (!parentWallet || !childWallet) {
            throw new Error("WALLET_NOT_FOUND");
        }

        if (parentWallet.status !== "active") {
            throw new Error("PARENT_WALLET_FROZEN");
        }

        if (childWallet.status !== "active") {
            throw new Error("CHILD_WALLET_FROZEN");
        }

        // Deduct requested amount from parent
        const [debitResult] = await connection.execute(
            `UPDATE wallets
             SET balance = balance - ?
             WHERE wallet_id = ?
             AND balance >= ?`,
            [
                request.amount,
                parentWallet.wallet_id,
                request.amount
            ]
        );

        if (debitResult.affectedRows !== 1) {
            throw new Error("INSUFFICIENT_BALANCE");
        }

        // Credit child wallet
        await connection.execute(
            `UPDATE wallets
             SET balance = balance + ?
             WHERE wallet_id = ?`,
            [
                request.amount,
                childWallet.wallet_id
            ]
        );

        // Record transfer
        await connection.execute(
            `INSERT INTO wallet_transactions
             (sender_wallet_id, receiver_wallet_id,
              amount, transaction_type, status, description)
             VALUES (?, ?, ?, 'transfer', 'completed', ?)`,
            [
                parentWallet.wallet_id,
                childWallet.wallet_id,
                request.amount,
                request.description || "Approved money request"
            ]
        );

        // Update request status
        await connection.execute(
            `UPDATE money_requests
             SET status = 'approved'
             WHERE request_id = ?`,
            [requestId]
        );

        await connection.commit();

        return {
            request_id: requestId,
            amount: request.amount,
            status: "approved",
            message: "Money request approved and amount transferred"
        };

    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }
        throw error;
    } finally {
        connection.release();
    }
};


// Child views their own money request history
const getChildRequests = async (childId) => {
    const [requests] = await pool.execute(
        `SELECT
            request_id,
            child_id,
            parent_id,
            amount,
            description,
            status,
            created_at,
            updated_at
         FROM money_requests
         WHERE child_id = ?
         ORDER BY created_at DESC`,
        [childId]
    );

    return requests;
};


module.exports = {
    createMoneyRequest,
    getParentRequests,
    getChildRequests,
    respondToMoneyRequest
};
