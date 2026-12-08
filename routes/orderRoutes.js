const express=require("express");

const {
  createOrder,
  cancelMyOrder,
  getMyOrders,
  getAllOrders,
  markCODPaymentSuccessful,
  updateOrderStatus
}=require("../controllers/orderController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.post("/",protect,createOrder);

router.get("/my-orders",protect,getMyOrders);
router.post("/:id/cancel",protect,cancelMyOrder);

router.get("/",protect,adminOnly,getAllOrders);

router.put("/:id/status",protect,adminOnly,updateOrderStatus);
router.put("/:id/payment-status",protect,adminOnly,markCODPaymentSuccessful);

module.exports=router;