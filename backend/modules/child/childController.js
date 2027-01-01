
const db = require("../../config/db");
const bcrypt = require("bcrypt");

const { encryptAadhaar } = require("../../utils/encryption");

const { createWallet } = require("../wallet/walletService");


const registerChild = async (req, res) => {

    let connection;

    try {
        const {
            first_name,
            middle_name,
            last_name,
            date_of_birth,
            parent_phone_number,
            email,
            password,
            aadhaar
        } = req.body;

        const phone = parent_phone_number.trim().replace(/^\+91/, "");
        const normalizedPhone = `+91${phone}`;
        const normalizedEmail = email.trim().toLowerCase();

        connection = await db.getConnection();

        await connection.beginTransaction();


        // Check whether child email is already registered
        const [existingChild] = await connection.execute(
            `SELECT user_id
             FROM users
             WHERE email = ?
             LIMIT 1`,
            [normalizedEmail]
        );

        if (existingChild.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        // Find parent
        const [parents] = await connection.execute(
            `SELECT user_id, first_name, last_name
             FROM users
             WHERE phone_number = ?
             AND role = 'parent'
             AND phone_verified = TRUE
             AND email_verified = TRUE
             FOR UPDATE`,
            [normalizedPhone]
        );

        if (parents.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Verified parent not found"
            });
        }

        const parent = parents[0];

        // Match middle name and last name
        const middleMatches =
            middle_name.trim().toLowerCase() ===
            parent.first_name.trim().toLowerCase();

        const lastMatches =
            last_name.trim().toLowerCase() ===
            parent.last_name.trim().toLowerCase();

        if (!middleMatches || !lastMatches) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Parent name details do not match"
            });
        }

        // Verify child email OTP
        const [emailOTP] = await connection.execute(
            `SELECT otp_id
             FROM otp_verifications
             WHERE identifier = ?
             AND purpose = 'child_email'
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
                message: "Please verify child email first"
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Encrypt Aadhaar
        const aadhaarData = encryptAadhaar(aadhaar);

        // Create child
        const [result] = await connection.execute(
            `INSERT INTO users (
                first_name, middle_name, last_name,
                date_of_birth, role, email,
                password_hash, aadhaar_encrypted,
                aadhaar_iv, aadhaar_auth_tag,
                phone_verified, email_verified, consent
            )
            VALUES (?, ?, ?, ?, 'child', ?, ?, ?, ?, ?, FALSE, TRUE, TRUE)`,
            [
                first_name.trim(),
                middle_name.trim(),
                last_name.trim(),
                date_of_birth,
                normalizedEmail,
                passwordHash,
                aadhaarData.encrypted,
                aadhaarData.iv,
                aadhaarData.authTag
            ]
        );

        const childId = result.insertId;


        // Automatically create child wallet
        await createWallet(connection, childId);


        // Establish relationship
        await connection.execute(
            `INSERT INTO parent_child (parent_id, child_id)
             VALUES (?, ?)`,
            [parent.user_id, childId]
        );

        // Consume OTP
        await connection.execute(
            `UPDATE otp_verifications
            SET is_active = FALSE
            WHERE otp_id = ?`,
            [emailOTP[0].otp_id]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Child registered and linked successfully",
            user: {
                user_id: childId,
                first_name,
                middle_name,
                last_name,
                email: normalizedEmail,
                role: "child",
                parent_id: parent.user_id
            }
        });

    
    } catch (error) {

        if (connection) await connection.rollback();

        // Handle duplicate database entries
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        console.error("Child Registration:", error);

        return res.status(500).json({
            success: false,
            message: "Child registration failed"
        });

    } finally {

        if (connection) connection.release();
    }
};


const getChildDashboard = async (req, res) => {
    try {
        // Get authenticated child's ID from JWT
        const childId = req.user.user_id;

        // Fetch child profile
        const [children] = await db.execute(
            `SELECT
                user_id,
                first_name,
                middle_name,
                last_name,
                date_of_birth,
                email,
                created_at
             FROM users
             WHERE user_id = ?
             AND role = 'child'
             LIMIT 1`,
            [childId]
        );

        if (children.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Child account not found"
            });
        }

        // Fetch linked parent information
        const [parents] = await db.execute(
            `SELECT
                u.user_id,
                u.first_name,
                u.last_name,
                u.relationship,
                u.phone_number,
                u.email
             FROM parent_child pc
             INNER JOIN users u
                ON pc.parent_id = u.user_id
             WHERE pc.child_id = ?
             AND u.role = 'parent'
             LIMIT 1`,
            [childId]
        );

        return res.status(200).json({
            success: true,
            message: "Child dashboard data fetched successfully",
            dashboard: {
                child: children[0],
                parent: parents.length > 0 ? parents[0] : null
            }
        });

    } catch (error) {
        console.error("Child Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch child dashboard"
        });
    }
};


module.exports = { registerChild , getChildDashboard };
