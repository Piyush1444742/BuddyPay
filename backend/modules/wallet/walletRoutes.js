
const express = require("express");
const router = express.Router();

// Controllers
const {
    getMyWallet,
    createTopupOrderController,
    verifyTopupPaymentController,
    transferMoneyController,
    getTransactionHistoryController,
    freezeChildWalletController,
    unfreezeChildWalletController
} = require("./walletController");

// Middleware
const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");
const validateRequest = require("../../middleware/validateRequest");

// Validators
const {
    createTopupOrderValidator,
    verifyTopupPaymentValidator,
    transferMoneyValidator,
    childWalletStatusValidator
} = require("./walletValidator");

// GET: Retrieve logged-in user's wallet
router.get(
    "/me",
    authMiddleware,
    getMyWallet
);

// POST: Create Razorpay order (Parent only)
router.post(
    "/topup/create-order",
    authMiddleware,
    roleMiddleware("parent"),
    createTopupOrderValidator,
    validateRequest,
    createTopupOrderController
);

// POST: Verify Razorpay payment (Parent only)
router.post(
    "/topup/verify",
    authMiddleware,
    roleMiddleware("parent"),
    verifyTopupPaymentValidator,
    validateRequest,
    verifyTopupPaymentController
);

router.post(
    "/transfer",
    authMiddleware,
    roleMiddleware("parent"),
    transferMoneyValidator,
    validateRequest,
    transferMoneyController
);

// GET: Transaction history for logged-in user
router.get(
    "/transactions",
    authMiddleware,
    getTransactionHistoryController
);

// Parent freezes child's wallet
router.patch(
    "/freeze-child",
    authMiddleware,
    roleMiddleware("parent"),
    childWalletStatusValidator,
    validateRequest,
    freezeChildWalletController
);

// Parent unfreezes child's wallet
router.patch(
    "/unfreeze-child",
    authMiddleware,
    roleMiddleware("parent"),
    childWalletStatusValidator,
    validateRequest,
    unfreezeChildWalletController
);

module.exports = router;
