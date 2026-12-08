const express=require("express");

const {
  createReview,
  getMyReviews,
  deleteMyReview,
  getProductReviews,
  getAllReviews
}=require("../controllers/reviewController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.post("/",protect,createReview);

router.get("/mine",protect,getMyReviews);
router.delete("/mine/:id",protect,deleteMyReview);

router.get("/product/:productId",getProductReviews);

router.get("/",protect,adminOnly,getAllReviews);

module.exports=router;