const express = require("express");
const router = express.Router();

const {
    getMyProfileController,
    getLinkedParentController,
    getLinkedChildrenController
} = require("./profileController");

const authMiddleware = require("../../middleware/authMiddleware");
const roleMiddleware = require("../../middleware/roleMiddleware");

// Both parent and child can view their own profile
router.get(
    "/me",
    authMiddleware,
    getMyProfileController
);

// Child views linked parent
router.get(
    "/parent",
    authMiddleware,
    roleMiddleware("child"),
    getLinkedParentController
);

// Parent views linked children
router.get(
    "/children",
    authMiddleware,
    roleMiddleware("parent"),
    getLinkedChildrenController
);

module.exports = router;