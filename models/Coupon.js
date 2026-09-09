const mongoose=require("mongoose");

const couponSchema=new mongoose.Schema({
  code:{
    type:String,
    required:true,
    unique:true,
    uppercase:true,
    trim:true
  },

  discountType:{
    type:String,
    enum:["percentage","fixed"],
    required:true
  },

  discountValue:{
    type:Number,
    required:true
  },

  minimumOrderAmount:{
    type:Number,
    default:0
  },

  maximumDiscount:{
    type:Number
  },

  expiryDate:{
    type:Date,
    required:true
  },

  usageLimit:{
    type:Number
  },

  usedCount:{
    type:Number,
    default:0
  },

  status:{
    type:Boolean,
    default:true
  }

},{timestamps:true});

module.exports=mongoose.model("Coupon",couponSchema);