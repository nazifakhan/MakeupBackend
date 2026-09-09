const express=require("express");

const {
  createReview,
  getProductReviews,
  getAllReviews,
  updateReviewStatus,
  deleteReview
}=require("../controllers/reviewController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.post("/",protect,createReview);

router.get("/product/:productId",getProductReviews);

router.get("/",protect,adminOnly,getAllReviews);

router.put("/:id/status",protect,adminOnly,updateReviewStatus);

router.delete("/:id",protect,adminOnly,deleteReview);

module.exports=router;