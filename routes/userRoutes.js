const express=require("express");
const {
  getDefaultAddress,
  saveDefaultAddress,
  getMyProfile,
  updateMyProfile,
  deleteMyAccount,
  getUsers,
  getUserById,
  updateUser,
  deleteUser
}=require("../controllers/userController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.get("/me/address",protect,getDefaultAddress);
router.put("/me/address",protect,saveDefaultAddress);
router.get("/me",protect,getMyProfile);
router.put("/me",protect,updateMyProfile);
router.delete("/me",protect,deleteMyAccount);

router.get("/",protect,adminOnly,getUsers);

router.get("/:id",protect,getUserById);

router.put("/:id",protect,updateUser);

router.delete("/:id",protect,adminOnly,deleteUser);

module.exports=router;