const Coupon=require("../models/Coupon");

const createCoupon=async(req,res)=>{
  try{
    const coupon=await Coupon.create(req.body);

    res.status(201).json({
      message:"Coupon created successfully",
      coupon
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getCoupons=async(req,res)=>{
  try{
    const coupons=await Coupon.find();

    res.json(coupons);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateCoupon=async(req,res)=>{
  try{
    const coupon=await Coupon.findByIdAndUpdate(
      req.params.id,
      req.body,
      {new:true}
    );

    if(!coupon){
      return res.status(404).json({
        message:"Coupon not found"
      });
    }

    res.json({
      message:"Coupon updated successfully",
      coupon
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteCoupon=async(req,res)=>{
  try{
    const coupon=await Coupon.findByIdAndDelete(req.params.id);

    if(!coupon){
      return res.status(404).json({
        message:"Coupon not found"
      });
    }

    res.json({
      message:"Coupon deleted successfully"
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createCoupon,
  getCoupons,
  updateCoupon,
  deleteCoupon
};