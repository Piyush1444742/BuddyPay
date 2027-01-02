
const db = require("../../config/db");
const QRCode = require("qrcode");

const { payMerchant } = require("../wallet/walletService");

// Generate merchant QR
const generateMerchantQR = async (merchantId) => {
    const [merchants] = await db.execute(
        `SELECT merchant_id, merchant_name, category
         FROM merchants
         WHERE merchant_id = ?
         AND is_active = TRUE`,
        [merchantId]
    );

    if (merchants.length === 0) {
        throw new Error("MERCHANT_NOT_FOUND");
    }

    const merchant = merchants[0];
    const qrData = `BUDDYPAY:${merchant.merchant_id}`;

    const qrCode = await QRCode.toDataURL(qrData);

    return {
        merchant,
        qrData,
        qrCode
    };
};

// Scan merchant QR
const getMerchantFromQR = async (qrData) => {
    if (typeof qrData !== "string") {
        throw new Error("INVALID_QR_CODE");
    }

    const match = qrData.trim().match(/^BUDDYPAY:(M\d{3})$/);

    if (!match) {
        throw new Error("INVALID_QR_CODE");
    }

    const merchantId = match[1];

    const [merchants] = await db.execute(
        `SELECT merchant_id, merchant_name, category
         FROM merchants
         WHERE merchant_id = ?
         AND is_active = TRUE`,
        [merchantId]
    );

    if (merchants.length === 0) {
        throw new Error("MERCHANT_NOT_FOUND");
    }

    return merchants[0];
};

// Process child merchant payment
const processMerchantPayment = async (
    childId,
    merchantId,
    amount
) => {
    return await payMerchant(
        childId,
        merchantId,
        amount
    );
};

module.exports = {
    generateMerchantQR,
    getMerchantFromQR,
    processMerchantPayment
};
