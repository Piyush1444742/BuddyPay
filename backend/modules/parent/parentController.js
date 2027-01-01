
const db = require("../../config/db");
const bcrypt = require("bcrypt");

const { encryptAadhaar } = require("../../utils/encryption");

const { createWallet } = require("../wallet/walletService");


const registerParent = async (req, res) => {

    let connection;

    try {
        const {
            first_name,
            last_name,
            date_of_birth,
            relationship,
            phone_number,
            email,
            password,
            aadhaar
        } = req.body;

        const phone = phone_number.trim().replace(/^\+91/, "");
        const normalizedPhone = `+91${phone}`;
        const normalizedEmail = email.trim().toLowerCase();

        connection = await db.getConnection();

        await connection.beginTransaction();

        // Verify parent phone OTP
        const [phoneOTP] = await connection.execute(
            `SELECT otp_id
             FROM otp_verifications
             WHERE identifier = ?
             AND purpose = 'parent_phone'
             AND verified_at IS NOT NULL
             AND is_active = TRUE
             AND expires_at > NOW()
             LIMIT 1
             FOR UPDATE`,
            [normalizedPhone]
        );

        if (phoneOTP.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Please verify phone number first"
            });
        }

        // Verify parent email OTP
        
        const [emailOTP] = await connection.execute(
            `SELECT otp_id
            FROM otp_verifications
            WHERE identifier = ?
            AND purpose = 'parent_email'
            AND verified_at IS NOT NULL
            AND is_active = TRUE
            AND expires_at > NOW()
            LIMIT 1
            FOR UPDATE`,
            [normalizedEmail]
        );


        if (emailOTP.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Please verify email first"
            });
        }

        // Check duplicate phone or email
        const [existing] = await connection.execute(
            `SELECT user_id FROM users
             WHERE phone_number = ? OR email = ?`,
            [normalizedPhone, normalizedEmail]
        );

        if (existing.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Phone number or email already registered"
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const aadhaarData = encryptAadhaar(aadhaar);

        const [result] = await connection.execute(
            `INSERT INTO users (
                first_name, last_name, date_of_birth,
                role, relationship, phone_number, email,
                password_hash, aadhaar_encrypted,
                aadhaar_iv, aadhaar_auth_tag,
                phone_verified, email_verified, consent
            )
            VALUES (?, ?, ?, 'parent', ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, TRUE)`,
            [
                first_name.trim(),
                last_name.trim(),
                date_of_birth,
                relationship,
                normalizedPhone,
                normalizedEmail,
                passwordHash,
                aadhaarData.encrypted,
                aadhaarData.iv,
                aadhaarData.authTag
            ]
        );

        const parentId = result.insertId;

        await createWallet(connection, parentId);
        // Consume verified OTP records
        await connection.execute(
            `UPDATE otp_verifications
            SET is_active = FALSE
            WHERE otp_id IN (?, ?)`,
            [phoneOTP[0].otp_id, emailOTP[0].otp_id]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Parent registered successfully",
            user: {
                user_id: result.insertId,
                first_name,
                last_name,
                email: normalizedEmail,
                role: "parent"
            }
        });

    
} catch (error) {

    if (connection) await connection.rollback();

    // Handle duplicate phone number or email
    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
            success: false,
            message: "Phone number or email already registered"
        });
    }

    console.error("Parent Registration:", error);

    return res.status(500).json({
        success: false,
        message: "Parent registration failed"
    });

}
 finally {
        if (connection) connection.release();
    }
};


const getParentDashboard = async (req, res) => {
    try {
        // Get authenticated parent's ID from JWT
        const parentId = req.user.user_id;

        // Fetch parent details
        const [parents] = await db.execute(
            `SELECT
                user_id,
                first_name,
                last_name,
                date_of_birth,
                relationship,
                phone_number,
                email,
                created_at
             FROM users
             WHERE user_id = ?
             AND role = 'parent'
             LIMIT 1`,
            [parentId]
        );

        if (parents.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Parent account not found"
            });
        }

        // Fetch linked children
        const [children] = await db.execute(
            `SELECT
                u.user_id,
                u.first_name,
                u.middle_name,
                u.last_name,
                u.date_of_birth,
                u.email
             FROM parent_child pc
             INNER JOIN users u
                ON pc.child_id = u.user_id
             WHERE pc.parent_id = ?
             AND u.role = 'child'
             ORDER BY u.user_id DESC`,
            [parentId]
        );

        return res.status(200).json({
            success: true,
            message: "Parent dashboard data fetched successfully",
            dashboard: {
                parent: parents[0],
                total_children: children.length,
                children: children
            }
        });

    } catch (error) {
        console.error("Parent Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch parent dashboard"
        });
    }
};

module.exports = { registerParent , getParentDashboard};
