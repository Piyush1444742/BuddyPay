
const QRCode = require("qrcode");
const db = require("../config/db");
const fs = require("fs");
const path = require("path");

const generateAllMerchantQRs = async () => {
    try {
        const [merchants] = await db.execute(
            `SELECT merchant_id, merchant_name
             FROM merchants
             WHERE is_active = TRUE
             ORDER BY merchant_id`
        );

        const qrDirectory = path.join(
            __dirname,
            "../public/merchant-qr"
        );

        // Create directory if it doesn't exist
        fs.mkdirSync(qrDirectory, { recursive: true });

        for (const merchant of merchants) {
            const qrData = `BUDDYPAY:${merchant.merchant_id}`;

            const filePath = path.join(
                qrDirectory,
                `${merchant.merchant_id}.png`
            );

            await QRCode.toFile(filePath, qrData, {
                width: 400,
                margin: 2,
                errorCorrectionLevel: "H"
            });

            console.log(
                `QR generated: ${merchant.merchant_name} (${merchant.merchant_id})`
            );
        }

        console.log("\nAll merchant QR codes generated successfully!");

    } catch (error) {
        console.error("QR generation failed:", error.message);
        process.exitCode = 1;

    } finally {
        await db.end();
    }
};

generateAllMerchantQRs();
