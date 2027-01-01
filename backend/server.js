
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const db = require("./config/db");

const parentRoutes = require("./modules/parent/parentRoutes");
const childRoutes = require("./modules/child/childRoutes");
const otpRoutes = require("./modules/otp/otpRoutes");
const authRoutes = require("./modules/auth/authRoutes");
const walletRoutes = require("./modules/wallet/walletRoutes");
const moneyRequestRoutes = require("./modules/moneyRequest/moneyRequestRoutes");
const profileRoutes = require("./modules/profile/profileRoutes");

const app = express();

app.use(cors());
app.use(express.json());


// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "BuddyPay API is running!"
    });
});

// Module routes
app.use("/api/parent", parentRoutes);
app.use("/api/child", childRoutes);
app.use("/api/otp", otpRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/money-requests", moneyRequestRoutes);
app.use("/api/profile", profileRoutes);

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        const connection = await db.getConnection();

        console.log("MySQL Connected Successfully!");

        connection.release();

        app.listen(PORT, () => {
            console.log(`BuddyPay Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Database Connection Failed:", error.message);
        process.exit(1);
    }
};

startServer();
