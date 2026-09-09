const express=require("express");

const {
  createBanner,
  getBanners,
  updateBanner,
  deleteBanner
}=require("../controllers/bannerController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.get("/",getBanners);

router.post("/",protect,adminOnly,createBanner);

router.put("/:id",protect,adminOnly,updateBanner);

router.delete("/:id",protect,adminOnly,deleteBanner);

module.exports=router;