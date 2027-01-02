
const { body } = require("express-validator");

// Validate scanned QR data
const scanQRValidator = [
    body("qrData")
        .isString()
        .withMessage("QR data must be a string")
        .bail()
        .trim()
        .notEmpty()
        .withMessage("QR data is required")
        .matches(/^BUDDYPAY:M\d{3}$/)
        .withMessage("Invalid BuddyPay QR format")
];

// Validate merchant payment
const paymentValidator = [
    body("merchantId")
        .isString()
        .withMessage("Merchant ID must be a string")
        .bail()
        .trim()
        .matches(/^M\d{3}$/)
        .withMessage("Invalid merchant ID"),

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
                throw new Error("Maximum payment amount is ₹50,000");
            }

            return true;
        })
];

module.exports = {
    scanQRValidator,
    paymentValidator
};
