const User=require("../models/User");
const Order=require("../models/Order");
const Payment=require("../models/Payment");
const Cart=require("../models/Cart");
const Wishlist=require("../models/Wishlist");
const Review=require("../models/Review");
const bcrypt=require("bcryptjs");
const {normalizePhone,phoneConflictFilter}=require("../services/contactValidation");

const getDefaultAddress=async(req,res)=>{
  try{
    const addresses=req.user.addresses||[];
    const savedAddress=addresses.find(item=>item.isDefault)||addresses[0];
    if(savedAddress){
      return res.json({address:savedAddress});
    }

    const lastOrder=await Order.findOne({
      user:req.user.id,
      orderStatus:{$ne:"cancelled"}
    }).sort({createdAt:-1}).select("shippingAddress").lean();

    res.json({address:lastOrder?.shippingAddress||null});
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const saveDefaultAddress=async(req,res)=>{
  try{
    const fields=["name","phone","street","city","state","pincode"];
    const address={};
    for(const field of fields){
      address[field]=typeof req.body?.address?.[field]==="string"
        ?req.body.address[field].trim()
        :"";
    }

    if(fields.some(field=>!address[field])){
      return res.status(400).json({message:"Complete all delivery address fields"});
    }

    if(!req.user.addresses) req.user.addresses=[];
    let defaultAddress=req.user.addresses.find(item=>item.isDefault)||req.user.addresses[0];
    req.user.addresses.forEach(item=>{item.isDefault=false;});
    if(defaultAddress){
      Object.assign(defaultAddress,address,{isDefault:true});
    }else{
      req.user.addresses.push({...address,isDefault:true});
      defaultAddress=req.user.addresses[0];
    }

    await req.user.save();
    res.json({
      message:"Delivery address saved",
      address:defaultAddress
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const getMyProfile=async(req,res)=>{
  res.json({user:req.user});
};

const updateMyProfile=async(req,res)=>{
  try{
    const {name,phone}=req.body;
    if(typeof name!=="string"||!name.trim()){
      return res.status(400).json({message:"Name is required"});
    }

    const phoneValue=typeof phone==="string"?phone.trim():"";
    const phoneDigits=normalizePhone(phoneValue);
    if(phoneValue&&(phoneDigits.length<7||phoneDigits.length>15)){
      return res.status(400).json({message:"Enter a phone number with 7 to 15 digits."});
    }
    if(phoneDigits&&phoneDigits!==normalizePhone(req.user.phone)){
      const phoneFilter=phoneConflictFilter(phoneValue,req.user._id);
      if(phoneFilter&&await User.findOne(phoneFilter)){
        return res.status(409).json({message:"This phone number is already used by another account."});
      }
    }

    req.user.name=name.trim();
    req.user.phone=phoneValue;
    await req.user.save();

    res.json({
      message:"Profile updated successfully",
      user:{
        id:req.user._id,
        name:req.user.name,
        email:req.user.email,
        phone:req.user.phone,
        role:req.user.role
      }
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const deleteMyAccount=async(req,res)=>{
  try{
    if(req.user.role!=="user"){
      return res.status(403).json({message:"Only customer accounts can be deleted here."});
    }

    const {password}=req.body;
    if(typeof password!=="string"||!password){
      return res.status(400).json({message:"Enter your current password to delete your account."});
    }

    const account=await User.findById(req.user.id).select("+password");
    if(!account){
      return res.status(404).json({message:"User not found"});
    }

    const passwordMatches=await bcrypt.compare(password,account.password);
    if(!passwordMatches){
      return res.status(401).json({message:"The password you entered is incorrect."});
    }

    const userId=account._id;
    await Order.updateMany(
      {user:userId},
      {$set:{user:null},$unset:{shippingAddress:1}}
    );
    await Payment.updateMany({user:userId},{$set:{user:null}});
    await Cart.deleteMany({user:userId});
    await Wishlist.deleteMany({user:userId});
    await Review.deleteMany({user:userId});
    await account.deleteOne();

    res.json({
      message:"Your account and personal details have been deleted. Order records were retained without your identity or shipping address."
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const getUsers=async(req,res)=>{
  try{
    const users=await User.find({role:"user"}).select("-password");

    res.json(users);
  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getUserById=async(req,res)=>{
  try{
    const user=await User.findById(req.params.id).select("-password");

    if(!user){
      return res.status(404).json({
        message:"User not found"
      });
    }

    res.json(user);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateUser=async(req,res)=>{
  try{
    const {name,phone,addresses}=req.body;

    const user=await User.findById(req.params.id).select("-password");

    if(!user){
      return res.status(404).json({
        message:"User not found"
      });
    }

    const phoneProvided=phone!==undefined;
    const phoneValue=typeof phone==="string"?phone.trim():"";
    const phoneDigits=normalizePhone(phoneValue);
    if(phoneProvided&&phoneValue&&(phoneDigits.length<7||phoneDigits.length>15)){
      return res.status(400).json({message:"Enter a phone number with 7 to 15 digits."});
    }
    if(phoneProvided&&phoneDigits&&phoneDigits!==normalizePhone(user.phone)){
      const phoneFilter=phoneConflictFilter(phoneValue,user._id);
      if(phoneFilter&&await User.findOne(phoneFilter)){
        return res.status(409).json({message:"This phone number is already used by another account."});
      }
    }

    if(name!==undefined) user.name=name;
    if(phoneProvided) user.phone=phoneValue;
    if(addresses!==undefined) user.addresses=addresses;
    await user.save();

    res.json({
      message:"User updated successfully",
      user
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteUser=async(req,res)=>{
  try{
    const user=await User.findByIdAndDelete(req.params.id);

    if(!user){
      return res.status(404).json({
        message:"User not found"
      });
    }

    res.json({
      message:"User deleted successfully"
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  getDefaultAddress,
  saveDefaultAddress,
  getMyProfile,
  updateMyProfile,
  deleteMyAccount,
  getUsers,
  getUserById,
  updateUser,
  deleteUser
};