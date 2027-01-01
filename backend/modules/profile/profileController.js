
const { getMyProfile,getLinkedParent,getLinkedChildren } = require("./profileService");

// Get logged-in user's profile
const getMyProfileController = async (req, res) => {
    try {
        const userId = req.user.user_id;

        const profile = await getMyProfile(userId);

        return res.status(200).json({
            success: true,
            message: "Profile retrieved successfully",
            profile
        });

    } catch (error) {
        console.error("Get profile error:", error);

        if (error.message === "USER_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve profile"
        });
    }
};

const getLinkedParentController = async (req, res) => {
    try {
        const childId = req.user.user_id;

        const parent = await getLinkedParent(childId);

        if (parent.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No linked parent found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Linked parent retrieved successfully",
            parent: parent[0]
        });

    } catch (error) {
        console.error("Get linked parent error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve linked parent"
        });
    }
};

const getLinkedChildrenController = async (req, res) => {
    try {
        const parentId = req.user.user_id;

        const children = await getLinkedChildren(parentId);

        return res.status(200).json({
            success: true,
            message: "Linked children retrieved successfully",
            total_children: children.length,
            children
        });

    } catch (error) {
        console.error("Get linked children error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve linked children"
        });
    }
};

module.exports = {
    getMyProfileController,
    getLinkedParentController,
    getLinkedChildrenController
};
