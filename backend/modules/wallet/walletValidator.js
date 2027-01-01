
const { body } = require("express-validator");

// Validate Razorpay order creation
const createTopupOrderValidator = [
    body("amount")
        .notEmpty()
        .withMessage("Amount is required")
        .bail()
        .isString()
        .withMessage("Amount must be a string")
        .bail()
        .matches(/^\d+(\.\d{1,2})?$/)
        .withMessage("Enter a valid amount with up to 2 decimal places")
        .bail()
        .custom((value) => {
            const amount = Number(value);

            if (!Number.isFinite(amount) || amount <= 0) {
                throw new Error("Amount must be greater than zero");
            }

            if (amount > 50000) {
                throw new Error("Maximum top-up amount is ₹50,000");
            }

            return true;
        })
];

// Validate Razorpay payment verification
const verifyTopupPaymentValidator = [
    body("razorpay_order_id")
        .trim()
        .notEmpty()
        .withMessage("Razorpay order ID is required"),

    body("razorpay_payment_id")
        .trim()
        .notEmpty()
        .withMessage("Razorpay payment ID is required"),

    body("razorpay_signature")
        .trim()
        .notEmpty()
        .withMessage("Razorpay signature is required")
        .bail()
        .matches(/^[a-fA-F0-9]{64}$/)
        .withMessage("Invalid Razorpay signature format")
];


const transferMoneyValidator = [
    body("child_id")
        .notEmpty()
        .withMessage("Child ID is required")
        .bail()
        .isInt({ min: 1 })
        .withMessage("Invalid child ID"),

    body("amount")
        .notEmpty()
        .withMessage("Amount is required")
        .bail()
        .isString()
        .withMessage("Amount must be a string")
        .bail()
        .matches(/^\d+(\.\d{1,2})?$/)
        .withMessage("Enter a valid amount with up to 2 decimal places")
        .bail()
        .custom((value) => {
            if (Number(value) <= 0 || Number(value) > 50000) {
                throw new Error("Amount must be between ₹0.01 and ₹50,000");
            }
            return true;
        })
];

const childWalletStatusValidator = [
    body("child_id")
        .notEmpty()
        .withMessage("Child ID is required")
        .bail()
        .isInt({ min: 1 })
        .withMessage("Invalid child ID")
];

module.exports = {
    createTopupOrderValidator,
    verifyTopupPaymentValidator,
    transferMoneyValidator,
    childWalletStatusValidator
};
