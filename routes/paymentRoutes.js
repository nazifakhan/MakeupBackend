const express=require("express");

const {
  createPayment,
  getPayments
}=require("../controllers/paymentController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.post("/",protect,createPayment);

router.get("/",protect,adminOnly,getPayments);

module.exports=router;