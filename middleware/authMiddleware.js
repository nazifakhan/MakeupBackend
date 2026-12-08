const jwt=require("jsonwebtoken");
const User=require("../models/User");

const protect=async(req,res,next)=>{
  try{
    const token=req.headers.authorization?.split(" ")[1];

    if(!token){
      return res.status(401).json({message:"Not authorized, token missing"});
    }

    const decoded=jwt.verify(token,process.env.JWT_SECRET);

    const user=await User.findById(decoded.id).select("-password");

    if(!user){
      return res.status(401).json({message:"User not found"});
    }

    if((decoded.tokenVersion??0)!==(user.tokenVersion||0)){
      return res.status(401).json({message:"Your session was ended after a password change. Please sign in again."});
    }

    req.user=user;

    next();
  }catch(error){
    res.status(401).json({message:"Invalid or expired token"});
  }
};

module.exports=protect;