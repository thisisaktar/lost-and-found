const express = require("express");
const router = express.Router();

const {createItem,getItemById,updateItem,deleteUser,getItemByCategory} = require("../controllers/itemcontroler");

const authMiddleware = require("../middleware/authmiddleware");


router.get("/",getItemByCategory);
router.get("/:id",getItemById)
router.post("/",authMiddleware,createItem);
router.patch("/:id",authMiddleware,updateItem);
router.delete("/:id",authMiddleware,deleteUser);


module.exports = router;