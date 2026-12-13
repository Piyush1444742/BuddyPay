
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const db = require("../../config/db");

// Generate 6-digit OTP
const generateOTP = () => {
    return crypto.randomInt(100000, 1000000).toString();
};


const saveOTP = async (identifier, purpose, otp) => {
    const connection = await db.getConnection();

    // Unique lock for this identifier and OTP purpose
    const lockName = "otp_" + crypto
        .createHash("sha256")
        .update(`${identifier}:${purpose}`)
        .digest("hex")
        .slice(0, 60);

    let lockAcquired = false;

    try {
        // Acquire lock (maximum wait: 5 seconds)
        const [lockResult] = await connection.execute(
            "SELECT GET_LOCK(?, 5) AS acquired",
            [lockName]
        );

        if (lockResult[0].acquired !== 1) {
            return {
                success: false,
                message: "OTP request is busy. Please try again."
            };
        }

        lockAcquired = true;

        await connection.beginTransaction();

        // Check requests made in the last hour
        const [requests] = await connection.execute(
            `SELECT COUNT(*) AS total,
                    MAX(created_at) AS last_request
             FROM otp_verifications
             WHERE identifier = ?
             AND purpose = ?
             AND created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR)`,
            [identifier, purpose]
        );

        const totalRequests = Number(requests[0].total);
        const lastRequest = requests[0].last_request;

        if (totalRequests >= 5) {
            await connection.rollback();

            return {
                success: false,
                message: "OTP request limit reached. Try again later."
            };
        }

        // 60-second resend cooldown
        if (lastRequest) {
            const elapsed =
                (Date.now() - new Date(lastRequest).getTime()) / 1000;

            if (elapsed < 60) {
                await connection.rollback();

                return {
                    success: false,
                    message: "Please wait 60 seconds before requesting another OTP."
                };
            }
        }

        // Invalidate previous OTPs
        await connection.execute(
            `UPDATE otp_verifications
             SET is_active = FALSE
             WHERE identifier = ?
             AND purpose = ?`,
            [identifier, purpose]
        );

        // Hash OTP
        const otpHash = await bcrypt.hash(otp, 10);

        // Expiry after 5 minutes
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

        await connection.execute(
            `INSERT INTO otp_verifications
             (identifier, purpose, otp_hash, expires_at, is_active)
             VALUES (?, ?, ?, ?, TRUE)`,
            [identifier, purpose, otpHash, expiresAt]
        );

        await connection.commit();

        if (process.env.NODE_ENV !== "production") {
            console.log(`Development OTP for ${identifier}: ${otp}`);
        }

        return {
            success: true,
            message: "OTP generated successfully"
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        // Always release the named lock
        if (lockAcquired) {
            try {
                await connection.execute(
                    "SELECT RELEASE_LOCK(?)",
                    [lockName]
                );
            } catch (lockError) {
                console.error("OTP lock release failed:", lockError.message);
            }
        }

        connection.release();
    }
};


// Verify OTP
const verifyOTP = async (identifier, purpose, enteredOTP) => {

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT *
             FROM otp_verifications
             WHERE identifier = ?
             AND purpose = ?
             AND is_active = TRUE
             AND verified_at IS NULL
             ORDER BY created_at DESC
             LIMIT 1
             FOR UPDATE`,
            [identifier, purpose]
        );

        if (rows.length === 0) {
            await connection.rollback();

            return {
                success: false,
                message: "OTP not found or already used"
            };
        }

        const record = rows[0];

        if (new Date(record.expires_at) <= new Date()) {
            await connection.execute(
                `UPDATE otp_verifications
                 SET is_active = FALSE
                 WHERE otp_id = ?`,
                [record.otp_id]
            );

            await connection.commit();

            return {
                success: false,
                message: "OTP expired"
            };
        }

        if (record.attempts >= 5) {
            await connection.execute(
                `UPDATE otp_verifications
                 SET is_active = FALSE
                 WHERE otp_id = ?`,
                [record.otp_id]
            );

            await connection.commit();

            return {
                success: false,
                message: "Maximum OTP attempts exceeded"
            };
        }

        const isMatch = await bcrypt.compare(
            enteredOTP,
            record.otp_hash
        );

        if (!isMatch) {

            const newAttempts = record.attempts + 1;

            await connection.execute(
                `UPDATE otp_verifications
                 SET attempts = ?,
                     is_active = ?
                 WHERE otp_id = ?`,
                [
                    newAttempts,
                    newAttempts < 5,
                    record.otp_id
                ]
            );

            await connection.commit();

            return {
                success: false,
                message: newAttempts >= 5
                    ? "Maximum OTP attempts exceeded"
                    : "Invalid OTP"
            };
        }

        // Mark verified but keep active for registration
        await connection.execute(
            `UPDATE otp_verifications
             SET verified_at = NOW()
             WHERE otp_id = ?`,
            [record.otp_id]
        );

        await connection.commit();

        return {
            success: true,
            message: "OTP verified successfully"
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
};


module.exports = {
    generateOTP,
    saveOTP,
    verifyOTP
};
