const Payment=require("../models/Payment");
const Order=require("../models/Order");
const Razorpay=require("razorpay");
const crypto=require("crypto");
const User=require("../models/User");
const {sendOrderConfirmation}=require("../services/mailer");

const sendOrderConfirmationOnce=async(user,order)=>{
  if(order.orderStatus==="cancelled") return false;
  const retrySendingBefore=new Date(Date.now()-10*60*1000);
  const claimedOrder=await Order.findOneAndUpdate({
    _id:order._id,
    orderStatus:{$ne:"cancelled"},
    $or:[
      {confirmationEmailStatus:{$in:["pending","failed"]}},
      {confirmationEmailStatus:{$exists:false}},
      {confirmationEmailStatus:"sending",confirmationEmailSendingAt:{$lt:retrySendingBefore}},
      {confirmationEmailStatus:"sending",confirmationEmailSendingAt:{$exists:false}}
    ]
  },{
    $set:{
      confirmationEmailStatus:"sending",
      confirmationEmailSendingAt:new Date()
    }
  },{returnDocument:"after"});

  if(!claimedOrder){
    const currentOrder=await Order.findById(order._id).select("confirmationEmailStatus").lean();
    return currentOrder?.confirmationEmailStatus==="sent";
  }

  let emailSent=false;
  try{
    emailSent=await sendOrderConfirmation({user,order:claimedOrder});
  }catch(error){
    console.error("Order confirmation email failed:",error.message);
  }

  const update=emailSent
    ?{
      $set:{
        confirmationEmailStatus:"sent",
        confirmationEmailSentAt:new Date()
      },
      $unset:{confirmationEmailSendingAt:""}
    }
    :{
      $set:{confirmationEmailStatus:"failed"},
      $unset:{
        confirmationEmailSentAt:"",
        confirmationEmailSendingAt:""
      }
    };
  await Order.updateOne({
    _id:order._id,
    confirmationEmailStatus:"sending"
  },update);

  return emailSent;
};

const createPayment=async(req,res)=>{
  try{
    const {orderId,method}=req.body;

    let order=await Order.findById(orderId);

    if(!order){
      return res.status(404).json({
        message:"Order not found"
      });
    }

    if(!order.user||order.user.toString()!==req.user.id){
      return res.status(403).json({
        message:"You are not allowed to pay for this order"
      });
    }

    if(order.orderStatus==="cancelled"){
      return res.status(409).json({message:"This order has been cancelled"});
    }

    if(order.paymentStatus==="paid"){
      return res.status(409).json({
        message:"This order has already been paid"
      });
    }

    if(method!=="COD"){
      return res.status(400).json({
        message:"Online payments must be completed through the secure payment gateway"
      });
    }

    let payment=await Payment.findOne({
      order:orderId,
      user:req.user.id,
      method:"COD"
    });

    if(!payment){
      payment=await Payment.create({
        order:orderId,
        user:req.user.id,
        amount:order.totalAmount,
        method:"COD",
        status:"pending"
      });
    }

    if(order.orderStatus==="pending"){
      const confirmedOrder=await Order.findOneAndUpdate({
        _id:order._id,
        user:req.user.id,
        orderStatus:"pending",
        paymentStatus:{$ne:"paid"}
      },{
        $set:{
          orderStatus:"confirmed",
          confirmedAt:new Date()
        }
      },{returnDocument:"after"});
      if(!confirmedOrder){
        const latestOrder=await Order.findById(order._id);
        if(!latestOrder){
          return res.status(404).json({message:"Order not found"});
        }
        if(latestOrder.orderStatus==="cancelled"||latestOrder.paymentStatus==="paid"){
          await Payment.deleteOne({_id:payment._id});
          return res.status(409).json({message:"This order can no longer be confirmed with cash on delivery"});
        }
        order=latestOrder;
      }else{
        order=confirmedOrder;
      }
    }

    const user=await User.findById(req.user.id).select("name email");
    const emailSent=user?await sendOrderConfirmationOnce(user,order):false;

    res.status(201).json({
      message:"Payment created",
      payment,
      order,
      emailSent
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const createRazorpayOrder=async(req,res)=>{
  try{
    const {orderId,method}=req.body;
    if(!["Card","UPI"].includes(method)){
      return res.status(400).json({message:"Select a supported online payment method"});
    }

    if(!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET){
      return res.status(503).json({message:"Secure online payment is not configured. Please choose cash on delivery or contact support."});
    }

    const order=await Order.findById(orderId);
    if(!order){
      return res.status(404).json({message:"Order not found"});
    }
    if(!order.user||order.user.toString()!==req.user.id){
      return res.status(403).json({message:"You are not allowed to pay for this order"});
    }
    if(order.orderStatus==="cancelled"){
      return res.status(409).json({message:"This order has been cancelled"});
    }
    if(order.paymentStatus==="paid"){
      return res.status(409).json({message:"This order has already been paid"});
    }

    const gateway=new Razorpay({
      key_id:process.env.RAZORPAY_KEY_ID,
      key_secret:process.env.RAZORPAY_KEY_SECRET
    });
    const gatewayOrder=await gateway.orders.create({
      amount:Math.round(Number(order.totalAmount)*100),
      currency:"INR",
      receipt:`glamora_${order._id}`,
      notes:{orderId:order._id.toString(),userId:req.user.id}
    });

    await Payment.create({
      order:order._id,
      user:req.user.id,
      amount:order.totalAmount,
      method,
      transactionId:gatewayOrder.id,
      status:"pending"
    });

    res.status(201).json({
      gatewayOrderId:gatewayOrder.id,
      amount:gatewayOrder.amount,
      currency:gatewayOrder.currency,
      keyId:process.env.RAZORPAY_KEY_ID
    });
  }catch(error){
    console.error("Razorpay order creation failed:",error.message);
    res.status(502).json({message:"Unable to start secure payment. Please try again or choose cash on delivery."});
  }
};

const verifyRazorpayPayment=async(req,res)=>{
  try{
    const {
      orderId,
      method,
      razorpay_order_id:gatewayOrderId,
      razorpay_payment_id:gatewayPaymentId,
      razorpay_signature:signature
    }=req.body;

    if(!["Card","UPI"].includes(method)||!gatewayOrderId||!gatewayPaymentId||!signature){
      return res.status(400).json({message:"Payment verification details are incomplete"});
    }
    if(!process.env.RAZORPAY_KEY_SECRET){
      return res.status(503).json({message:"Secure payment verification is not configured"});
    }

    let order=await Order.findById(orderId);
    if(!order){
      return res.status(404).json({message:"Order not found"});
    }
    if(!order.user||order.user.toString()!==req.user.id){
      return res.status(403).json({message:"You are not allowed to confirm this order"});
    }
    if(order.orderStatus==="cancelled"){
      return res.status(409).json({message:"This order has been cancelled"});
    }

    const expected=crypto
      .createHmac("sha256",process.env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest("hex");
    const expectedBuffer=Buffer.from(expected);
    const signatureBuffer=Buffer.from(signature);
    if(expectedBuffer.length!==signatureBuffer.length||!crypto.timingSafeEqual(expectedBuffer,signatureBuffer)){
      return res.status(400).json({message:"Payment signature is invalid"});
    }

    let payment=await Payment.findOne({
      order:order._id,
      user:req.user.id,
      method,
      transactionId:gatewayOrderId
    });
    if(!payment){
      const alreadyVerified=await Payment.findOne({
        order:order._id,
        user:req.user.id,
        transactionId:gatewayPaymentId,
        status:"success"
      });
      if(alreadyVerified&&order.paymentStatus==="paid"){
        const user=await User.findById(req.user.id).select("name email");
        const emailSent=user?await sendOrderConfirmationOnce(user,order):false;
        return res.json({message:"Payment already verified",order,payment:alreadyVerified,emailSent});
      }
      return res.status(404).json({message:"Pending payment record was not found"});
    }

    const gateway=new Razorpay({
      key_id:process.env.RAZORPAY_KEY_ID,
      key_secret:process.env.RAZORPAY_KEY_SECRET
    });
    const gatewayPayment=await gateway.payments.fetch(gatewayPaymentId);
    if(gatewayPayment.order_id!==gatewayOrderId
      ||gatewayPayment.status!=="captured"
      ||Number(gatewayPayment.amount)!==Math.round(Number(order.totalAmount)*100)
      ||gatewayPayment.currency!=="INR"){
      return res.status(400).json({message:"The payment gateway has not confirmed the expected captured amount"});
    }

    const paymentMethods={
      card:"Card",
      upi:"UPI",
      netbanking:"Net Banking"
    };
    const verifiedMethod=paymentMethods[gatewayPayment.method];
    if(!verifiedMethod){
      return res.status(400).json({message:"The payment method is not supported for this order"});
    }

    if(order.paymentStatus!=="paid"){
      const confirmationFields={
        paymentStatus:"paid",
        confirmedAt:order.confirmedAt||new Date()
      };
      if(order.orderStatus==="pending"){
        confirmationFields.orderStatus="confirmed";
      }
      const confirmedOrder=await Order.findOneAndUpdate({
        _id:order._id,
        user:req.user.id,
        orderStatus:{$ne:"cancelled"},
        paymentStatus:{$ne:"paid"}
      },{$set:confirmationFields},{returnDocument:"after"});
      if(!confirmedOrder){
        return res.status(409).json({message:"This order was cancelled or already completed"});
      }
      order=confirmedOrder;
    }

    payment.transactionId=gatewayPaymentId;
    payment.method=verifiedMethod;
    payment.status="success";
    payment.paidAt=new Date();
    await payment.save();

    const user=await User.findById(req.user.id).select("name email");
    const emailSent=user?await sendOrderConfirmationOnce(user,order):false;

    res.json({
      message:"Payment verified and order confirmed",
      order,
      payment,
      emailSent
    });
  }catch(error){
    console.error("Razorpay verification failed:",error.message);
    res.status(500).json({message:"Unable to verify payment. Please contact support before retrying."});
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
  createRazorpayOrder,
  verifyRazorpayPayment,
  getPayments
};