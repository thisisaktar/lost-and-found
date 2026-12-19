const express  = require("express");
const router = express.Router();

const {
    createClaim,
    getMyClaims,
    getReceivedClaims,
    getClaimContact,
    reviewClaims,
} = require("../controllers/claimcontroller");

const authMiddleware = require("../middleware/authmiddleware");

router.post("/:itemId",authMiddleware,createClaim);
router.get("/mine",authMiddleware,getMyClaims);
router.get("/received",authMiddleware,getReceivedClaims);
router.get("/:claimId/contact",authMiddleware,getClaimContact);
router.patch("/:claimId",authMiddleware,reviewClaims);
module.exports = router;