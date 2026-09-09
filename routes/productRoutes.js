const express=require("express");

const {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct
}=require("../controllers/productController");

const protect=require("../middleware/authMiddleware");
const adminOnly=require("../middleware/adminMiddleware");

const router=express.Router();

router.get("/",getProducts);

router.get("/:id",getProductById);

router.post("/",protect,adminOnly,createProduct);

router.put("/:id",protect,adminOnly,updateProduct);

router.delete("/:id",protect,adminOnly,deleteProduct);

module.exports=router;