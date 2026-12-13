
const crypto = require("crypto");

const encryptAadhaar = (aadhaar) => {

    const key = Buffer.from(
        process.env.AADHAAR_ENCRYPTION_KEY,
        "hex"
    );

    if (key.length !== 32) {
        throw new Error("Invalid Aadhaar encryption key");
    }

    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv(
        "aes-256-gcm",
        key,
        iv
    );

    let encrypted = cipher.update(
        aadhaar,
        "utf8",
        "hex"
    );

    encrypted += cipher.final("hex");

    const authTag = cipher.getAuthTag();

    return {
        encrypted,
        iv: iv.toString("hex"),
        authTag: authTag.toString("hex")
    };
};

module.exports = { encryptAadhaar };
