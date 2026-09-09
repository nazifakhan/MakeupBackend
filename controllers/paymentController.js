const Payment=require("../models/Payment");
const Order=require("../models/Order");

const createPayment=async(req,res)=>{
  try{
    const {orderId,method}=req.body;

    const order=await Order.findById(orderId);

    if(!order){
      return res.status(404).json({
        message:"Order not found"
      });
    }

    const payment=await Payment.create({
      order:orderId,
      user:req.user.id,
      amount:order.totalAmount,
      method,
      status:method==="COD"?"pending":"success",
      paidAt:method==="COD"?null:new Date()
    });

    if(method!=="COD"){
      order.paymentStatus="paid";
      await order.save();
    }

    res.status(201).json({
      message:"Payment created",
      payment
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getPayments=async(req,res)=>{
  try{
    const payments=await Payment.find()
      .populate("user","name email")
      .populate("order","totalAmount orderStatus");

    res.json(payments);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createPayment,
  getPayments
};