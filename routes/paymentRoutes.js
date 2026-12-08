const express=require("express");

const {
  createPayment,
  createRazorpayOrder,
  verifyRazorpayPayment,
  getPayments
}=require("../controllers/paymentController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.post("/",protect,createPayment);
router.post("/razorpay/order",protect,createRazorpayOrder);
router.post("/razorpay/verify",protect,verifyRazorpayPayment);

router.get("/",protect,adminOnly,getPayments);

module.exports=router;