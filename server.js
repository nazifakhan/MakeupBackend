const dns=require("dns");

dns.setServers(["8.8.8.8","1.1.1.1"]);
require("dotenv").config();

const express=require("express");
const cors=require("cors");
const connectDB=require("./config/db.config.js");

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

const app=express();

connectDB();

app.use(cors());
app.use(express.json());

app.get("/",(req,res)=>{
  res.send("Glamora API is running");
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

const PORT=process.env.PORT||5000;

app.listen(PORT,()=>{
  console.log(`Server running on http://localhost:${PORT}`);
});