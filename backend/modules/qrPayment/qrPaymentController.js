
const {
    generateMerchantQR,
    getMerchantFromQR,
    processMerchantPayment
} = require("./qrPaymentService");

// Generate merchant QR
const generateQR = async (req, res) => {
    try {
        const { merchantId } = req.params;

        const result = await generateMerchantQR(merchantId);

        return res.status(200).json({
            success: true,
            message: "Merchant QR generated successfully",
            data: result
        });

    } catch (error) {
        console.error("Generate QR Error:", error.message);

        if (error.message === "MERCHANT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Merchant not found or inactive"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to generate merchant QR"
        });
    }
};

// Scan merchant QR
const scanQR = async (req, res) => {
    try {
        const { qrData } = req.body;

        const merchant = await getMerchantFromQR(qrData);

        return res.status(200).json({
            success: true,
            message: "Merchant details fetched successfully",
            data: { merchant }
        });

    } catch (error) {
        console.error("Scan QR Error:", error.message);

        if (error.message === "INVALID_QR_CODE") {
            return res.status(400).json({
                success: false,
                message: "Invalid QR code"
            });
        }

        if (error.message === "MERCHANT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Merchant not found or inactive"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to scan QR code"
        });
    }
};

// Child pays merchant
const payMerchantController = async (req, res) => {
    try {
        const childId = req.user.user_id;
        const { merchantId, amount } = req.body;

        const result = await processMerchantPayment(
            childId,
            merchantId,
            amount
        );

        return res.status(200).json({
            success: true,
            message: "Merchant payment completed successfully",
            data: result
        });

    } catch (error) {
        console.error("Merchant Payment Error:", error.message);

        const errors = {
            MERCHANT_NOT_FOUND: [404, "Merchant not found or inactive"],
            WALLET_NOT_FOUND: [404, "Child wallet not found"],
            WALLET_FROZEN: [403, "Your wallet is frozen"],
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
            message: "Unable to process merchant payment"
        });
    }
};

module.exports = {
    generateQR,
    scanQR,
    payMerchantController
};
