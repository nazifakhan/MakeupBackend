const dns=require("dns");
const path=require("path");

dns.setServers(["8.8.8.8","1.1.1.1"]);
require("dotenv").config({path:path.join(__dirname,".env.admin.local")});
require("dotenv").config();

const express=require("express");
const cors=require("cors");
const connectDB=require("./config/db.config.js");
const ensureAdminUser=require("./config/ensureAdminUser");

const authRoutes=require("./routes/authRoutes");
const userRoutes=require("./routes/userRoutes");
const categoryRoutes=require("./routes/categoryRoutes");
const brandRoutes=require("./routes/brandRoutes");
const productRoutes=require("./routes/productRoutes");
const cartRoutes=require("./routes/cartRoutes");
const wishlistRoutes=require("./routes/wishlistRoutes");
const orderRoutes=require("./routes/orderRoutes");
const paymentRoutes=require("./routes/paymentRoutes");
const reviewRoutes=require("./routes/reviewRoutes");
const couponRoutes=require("./routes/couponRoutes");
const bannerRoutes=require("./routes/bannerRoutes");
const assistantRoutes=require("./routes/assistantRoutes");

const app=express();

app.use(cors());
app.use(express.json());

app.get("/",(req,res)=>{
  res.send("Glamora API is running");
});

let adminSetupPromise;

const initializeBackend=async()=>{
  await connectDB();

  if(!adminSetupPromise){
    adminSetupPromise=ensureAdminUser().catch((error)=>{
      adminSetupPromise=undefined;
      throw error;
    });
  }

  await adminSetupPromise;
};

app.use("/api",async(req,res,next)=>{
  try{
    await initializeBackend();
    next();
  }catch(error){
    console.error("Backend initialization failed:",error.message);
    res.status(503).json({
      message:"The API is unavailable. Check the backend database configuration."
    });
  }
});

app.use("/api/auth",authRoutes);
app.use("/api/users",userRoutes);
app.use("/api/categories",categoryRoutes);
app.use("/api/brands",brandRoutes);
app.use("/api/products",productRoutes);
app.use("/api/cart",cartRoutes);
app.use("/api/wishlist",wishlistRoutes);
app.use("/api/orders",orderRoutes);
app.use("/api/payments",paymentRoutes);
app.use("/api/reviews",reviewRoutes);
app.use("/api/coupons",couponRoutes);
app.use("/api/banners",bannerRoutes);
app.use("/api/assistant",assistantRoutes);

const PORT=process.env.PORT||5000;

if(require.main===module){
  app.listen(PORT,()=>{
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports=app;
