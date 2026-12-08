const express=require("express");

const {
  createCoupon,
  getCoupons,
  getAvailableCoupons,
  updateCoupon,
  deleteCoupon
}=require("../controllers/couponController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.get("/available",getAvailableCoupons);

router.get("/",protect,adminOnly,getCoupons);

router.post("/",protect,adminOnly,createCoupon);

router.put("/:id",protect,adminOnly,updateCoupon);

router.delete("/:id",protect,adminOnly,deleteCoupon);

module.exports=router;