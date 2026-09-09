const express=require("express");

const {
  createBrand,
  getBrands,
  getBrandById,
  updateBrand,
  deleteBrand
}=require("../controllers/brandController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.get("/",getBrands);

router.get("/:id",getBrandById);

router.post("/",protect,adminOnly,createBrand);

router.put("/:id",protect,adminOnly,updateBrand);

router.delete("/:id",protect,adminOnly,deleteBrand);

module.exports=router;