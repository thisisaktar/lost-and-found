const mongoose = require("mongoose");
const claims = require("../models/claim");
const items = require("../models/items");

const createClaim = async (request, response) => {
    try {
        const { itemId } = request.params;
        const message = request.body && request.body.message;
        const claimantId = request.user.id;

        if (!mongoose.isValidObjectId(itemId)) {
            return response.status(400).json({ message: "Invalid item ID" });
        }

        if (
            typeof message !== "string" ||
            message.trim().length < 10 ||
            message.trim().length > 500
        ) {
            return response.status(400).json({
                message: "Claim description must contain 10 to 500 characters",
            });
        }

        const item = await items.findById(itemId);
        if (!item) {
            return response.status(404).json({ message: "Item not found" });
        }

        if (item.status !== "found") {
            return response.status(409).json({
                message: "Only found items can be claimed",
            });
        }

        if (String(item.reportedId) === String(claimantId)) {
            return response.status(403).json({
                message: "You cannot claim an item you reported",
            });
        }

        const existingClaim = await claims.findOne({
            itemId,
            claimantId,
            status: "pending",
        });
        if (existingClaim) {
            return response.status(409).json({
                message: "You already have a pending claim for this item",
            });
        }

        const claim = await claims.create({
            itemId,
            claimantId,
            reporterId: item.reportedId,
            message: message.trim(),
        });

        const stillAvailable = await items.exists({
            _id: itemId,
            status: "found",
        });
        if (!stillAvailable) {
            await claims.deleteOne({ _id: claim._id, status: "pending" });
            return response.status(409).json({
                message: "This item is no longer available to claim",
            });
        }

        return response.status(201).json({
            message: "Claim request submitted successfully",
            claim,
        });
    } catch (error) {
        if (error.code === 11000) {
            return response.status(409).json({
                message: "You already have a pending claim for this item",
            });
        }
        console.error("Could not submit claim:", error);
        return response.status(500).json({ message: "Could not submit claim" });
    }
};

const getMyClaims = async (request, response) => {
    try {
        const myclaims = await claims
            .find({ claimantId: request.user.id })
            .populate({
                path: "itemId",
                select: "title category description location imgUrl status",
            })
            .sort({ createdAt: -1 });

        return response.status(200).json({
            count: myclaims.length,
            myclaims,
        });
    } catch (error) {
        console.error("Could not load claims:", error);
        return response.status(500).json({ message: "Could not load your claims" });
    }
};

const getReceivedClaims = async (request, response) => {
    try {
        const myclaims = await claims
            .find({ reporterId: request.user.id })
            .populate({
                path: "itemId",
                select: "title category location imgUrl status",
            })
            .populate({
                path: "claimantId",
                select: "name",
            })
            .sort({ createdAt: -1 });

        return response.status(200).json({
            count: myclaims.length,
            myclaims,
        });
    } catch (error) {
        console.error("Could not load received claims:", error);
        return response.status(500).json({ message: "Could not load received claims" });
    }
};

const getClaimContact = async (request, response) => {
    try {
        const { claimId } = request.params;
        if (!mongoose.isValidObjectId(claimId)) {
            return response.status(400).json({ message: "Invalid claim ID" });
        }

        const claim = await claims.findOne({
            _id: claimId,
            status: "approved",
            $or: [
                { claimantId: request.user.id },
                { reporterId: request.user.id },
            ],
        });
        if (!claim) {
            return response.status(404).json({
                message: "Approved claim not found for this account",
            });
        }

        const item = await items.findById(claim.itemId).select("contactInfo");
        if (!item) {
            return response.status(404).json({ message: "Item not found" });
        }

        return response.status(200).json({ contactInfo: item.contactInfo });
    } catch (error) {
        console.error("Could not load claim contact:", error);
        return response.status(500).json({ message: "Could not load contact details" });
    }
};

const reviewClaims = async (request, response) => {
    try {
        const { claimId } = request.params;
        const status = request.body && request.body.status;

        if (!mongoose.isValidObjectId(claimId)) {
            return response.status(400).json({ message: "Invalid claim ID" });
        }
        if (!["approved", "rejected"].includes(status)) {
            return response.status(400).json({
                message: "Status must be approved or rejected",
            });
        }

        const claim = await claims.findOne({
            _id: claimId,
            reporterId: request.user.id,
            status: "pending",
        });
        if (!claim) {
            return response.status(404).json({
                message: "Pending claim not found for an item you reported",
            });
        }
        if (String(claim.claimantId) === String(request.user.id)) {
            return response.status(403).json({
                message: "You cannot review your own claim",
            });
        }

        if (status === "rejected") {
            const rejectedClaim = await claims.findOneAndUpdate(
                {
                    _id: claimId,
                    reporterId: request.user.id,
                    status: "pending",
                },
                { $set: { status: "rejected" } },
                { new: true, runValidators: true }
            );

            if (!rejectedClaim) {
                return response.status(409).json({
                    message: "This claim has already been reviewed",
                });
            }

            return response.status(200).json({
                message: "Claim rejected",
                claim: rejectedClaim,
            });
        }

        // The item's conditional status change acts as the single-winner lock for concurrent approvals.
        const updatedItem = await items.findOneAndUpdate(
            {
                _id: claim.itemId,
                reportedId: request.user.id,
                status: "found",
            },
            { $set: { status: "claimed" } },
            { new: true }
        );
        if (!updatedItem) {
            return response.status(409).json({
                message: "This item is no longer available to claim",
            });
        }

        const approvedClaim = await claims.findOneAndUpdate(
            {
                _id: claimId,
                reporterId: request.user.id,
                status: "pending",
            },
            { $set: { status: "approved" } },
            { new: true, runValidators: true }
        );
        if (!approvedClaim) {
            await items.findOneAndUpdate(
                { _id: claim.itemId, reportedId: request.user.id, status: "claimed" },
                { $set: { status: "found" } }
            );
            return response.status(409).json({
                message: "This claim has already been reviewed",
            });
        }

        await claims.updateMany(
            {
                itemId: claim.itemId,
                _id: { $ne: claim._id },
                status: "pending",
            },
            { $set: { status: "rejected" } }
        );

        return response.status(200).json({
            message: "Claim approved",
            claim: approvedClaim,
        });
    } catch (error) {
        console.error("Could not review claim:", error);
        return response.status(500).json({ message: "Could not review claim" });
    }
};

module.exports = {
    createClaim,
    getMyClaims,
    getReceivedClaims,
    getClaimContact,
    reviewClaims,
};
