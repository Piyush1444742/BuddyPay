
const {
    getWalletByUserId,
    createTopupOrder,
    verifyTopupPayment,
    transferMoney,
    getTransactionHistory,
    updateChildWalletStatus
} = require("./walletService");

// Get logged-in user's wallet
const getMyWallet = async (req, res) => {
    try {
        const userId = req.user.user_id;

        const wallet = await getWalletByUserId(userId);

        if (!wallet) {
            return res.status(404).json({
                success: false,
                message: "Wallet not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Wallet retrieved successfully",
            wallet
        });

    } catch (error) {
        console.error("Get wallet error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


const createTopupOrderController = async (req, res) => {
    try {
        const userId = req.user.user_id;
        const { amount } = req.body;

        const order = await createTopupOrder(userId, amount);

        return res.status(201).json({
            success: true,
            message: "Payment order created successfully",
            order
        });

    } catch (error) {
        console.error("Create top-up order error:", error);

        if (error.message === "WALLET_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Wallet not found"
            });
        }

        if (error.message === "WALLET_FROZEN") {
            return res.status(403).json({
                success: false,
                message: "Your wallet is frozen"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create payment order"
        });
    }
};


const verifyTopupPaymentController = async (req, res) => {
    try {
        const userId = req.user.user_id;

        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        const result = await verifyTopupPayment(
            userId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        return res.status(200).json({
            success: true,
            message: "Payment verified and wallet credited successfully",
            transaction: result
        });

    } catch (error) {
        console.error("Verify top-up payment error:", error);

        const errors = {
            INVALID_PAYMENT_SIGNATURE: [400, "Invalid payment signature"],
            PAYMENT_NOT_CAPTURED: [400, "Payment has not been captured"],
            TOPUP_NOT_FOUND: [404, "Top-up order not found"],
            PAYMENT_ALREADY_PROCESSED: [409, "Payment already processed"],
            PAYMENT_AMOUNT_MISMATCH: [400, "Payment amount mismatch"],
            PAYMENT_CURRENCY_MISMATCH: [400, "Payment currency mismatch"],
            INVALID_TOPUP_STATUS: [400, "Invalid top-up status"],
            WALLET_NOT_FOUND: [404, "Wallet not found"]
        };

        const knownError = errors[error.message];

        if (knownError) {
            return res.status(knownError[0]).json({
                success: false,
                message: knownError[1]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to verify payment"
        });
    }
};


const transferMoneyController = async (req, res) => {
    try {
        const parentId = req.user.user_id;
        const { child_id, amount, description } = req.body;

        const result = await transferMoney(
            parentId,
            Number(child_id),
            amount,
            description
        );

        return res.status(200).json({
            success: true,
            message: "Money transferred successfully",
            transaction: result
        });

    } catch (error) {
        console.error("Transfer error:", error);

        const errors = {
            CHILD_NOT_LINKED: [403, "This child is not linked to your account"],
            WALLET_NOT_FOUND: [404, "Wallet not found"],
            PARENT_WALLET_FROZEN: [403, "Your wallet is frozen"],
            CHILD_WALLET_FROZEN: [403, "Child wallet is frozen"],
            INSUFFICIENT_BALANCE: [400, "Insufficient wallet balance"]
        };

        const knownError = errors[error.message];

        if (knownError) {
            return res.status(knownError[0]).json({
                success: false,
                message: knownError[1]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to complete transfer"
        });
    }
};


const getTransactionHistoryController = async (req, res) => {
    try {
        const userId = req.user.user_id;

        const transactions = await getTransactionHistory(userId);

        return res.status(200).json({
            success: true,
            message: "Transaction history retrieved successfully",
            total_transactions: transactions.length,
            transactions
        });

    } catch (error) {
        console.error("Transaction history error:", error);

        if (error.message === "WALLET_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Wallet not found"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve transaction history"
        });
    }
};

// Parent freezes child's wallet
const freezeChildWalletController = async (req, res) => {
    try {
        const parentId = req.user.user_id;
        const { child_id } = req.body;

        const result = await updateChildWalletStatus(
            parentId,
            Number(child_id),
            "frozen"
        );

        return res.status(200).json({
            success: true,
            message: "Child wallet frozen successfully",
            wallet: result
        });

    } catch (error) {
        console.error("Freeze child wallet error:", error);

        const errors = {
            CHILD_NOT_LINKED: [403, "Child is not linked to this parent"],
            WALLET_NOT_FOUND: [404, "Child wallet not found"],
            WALLET_ALREADY_IN_STATUS: [409, "Child wallet is already frozen"]
        };

        const knownError = errors[error.message];

        if (knownError) {
            return res.status(knownError[0]).json({
                success: false,
                message: knownError[1]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to freeze child wallet"
        });
    }
};

// Parent unfreezes child's wallet
const unfreezeChildWalletController = async (req, res) => {
    try {
        const parentId = req.user.user_id;
        const { child_id } = req.body;

        const result = await updateChildWalletStatus(
            parentId,
            Number(child_id),
            "active"
        );

        return res.status(200).json({
            success: true,
            message: "Child wallet unfrozen successfully",
            wallet: result
        });

    } catch (error) {
        console.error("Unfreeze child wallet error:", error);

        const errors = {
            CHILD_NOT_LINKED: [403, "Child is not linked to this parent"],
            WALLET_NOT_FOUND: [404, "Child wallet not found"],
            WALLET_ALREADY_IN_STATUS: [409, "Child wallet is already active"]
        };

        const knownError = errors[error.message];

        if (knownError) {
            return res.status(knownError[0]).json({
                success: false,
                message: knownError[1]
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to unfreeze child wallet"
        });
    }
};

module.exports = {
    getMyWallet,
    createTopupOrderController,
    verifyTopupPaymentController,
    transferMoneyController,
    getTransactionHistoryController,
    freezeChildWalletController,
    unfreezeChildWalletController
};
