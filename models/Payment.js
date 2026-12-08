const mongoose=require("mongoose");

const paymentSchema=new mongoose.Schema({
  order:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"Order",
    required:true
  },

  user:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"User",
    required:false
  },

  amount:{
    type:Number,
    required:true
  },

  method:{
    type:String,
    enum:["COD","UPI","Card","Net Banking"],
    required:true
  },

  transactionId:{
    type:String
  },

  status:{
    type:String,
    enum:["pending","success","failed","refunded"],
    default:"pending"
  },

  paidAt:{
    type:Date
  }

},{timestamps:true});

module.exports=mongoose.model("Payment",paymentSchema);