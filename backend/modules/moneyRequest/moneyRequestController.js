
const {
    createMoneyRequest,
    getParentRequests,
    getChildRequests,
    respondToMoneyRequest,
} = require("./moneyRequestService");

// 1. Child creates a money request
const createMoneyRequestController = async (req, res) => {
    try {
        const childId = req.user.user_id;
        const { amount, description } = req.body;

        const result = await createMoneyRequest(
            childId,
            amount,
            description
        );

        return res.status(201).json({
            success: true,
            message: "Money request created successfully",
            request: result
        });

    } catch (error) {
        console.error("Create money request error:", error);

        if (error.message === "INVALID_AMOUNT") {
            return res.status(400).json({
                success: false,
                message: "Invalid money request amount"
            });
        }

        if (error.message === "PARENT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "No linked parent found"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create money request"
        });
    }
};

// 2. Parent views money requests
const getParentRequestsController = async (req, res) => {
    try {
        const parentId = req.user.user_id;

        const requests = await getParentRequests(parentId);

        return res.status(200).json({
            success: true,
            message: "Money requests retrieved successfully",
            total_requests: requests.length,
            requests
        });

    } catch (error) {
        console.error("Get money requests error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve money requests"
        });
    }
};

// 3. Parent approves or rejects request
const respondToMoneyRequestController = async (req, res) => {
    try {
        const parentId = req.user.user_id;
        const { request_id, action } = req.body;

        const result = await respondToMoneyRequest(
            parentId,
            Number(request_id),
            action
        );

        return res.status(200).json({
            success: true,
            message: result.message || `Money request ${action}ed successfully`,
            request: result
        });

    } catch (error) {
        console.error("Respond to money request error:", error);

        const errors = {
            REQUEST_NOT_FOUND: [404, "Money request not found"],
            REQUEST_ALREADY_PROCESSED: [409, "Money request already processed"],
            CHILD_NOT_LINKED: [403, "Child is not linked to this parent"],
            WALLET_NOT_FOUND: [404, "Wallet not found"],
            PARENT_WALLET_FROZEN: [403, "Parent wallet is frozen"],
            CHILD_WALLET_FROZEN: [403, "Child wallet is frozen"],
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
            message: "Unable to process money request"
        });
    }
};

// Child views their own money request history
const getChildRequestsController = async (req, res) => {
    try {
        const childId = req.user.user_id;

        const requests = await getChildRequests(childId);

        return res.status(200).json({
            success: true,
            message: "Money request history fetched successfully",
            requests
        });

    } catch (error) {
        console.error("Get child requests error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    createMoneyRequestController,
    getParentRequestsController,
    getChildRequestsController,
    respondToMoneyRequestController,
};
