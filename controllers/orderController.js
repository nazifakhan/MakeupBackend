const Order=require("../models/Order");
const Cart=require("../models/Cart");
const Payment=require("../models/Payment");
const Coupon=require("../models/Coupon");
const couponIsAvailable=require("../services/couponEligibility");

const createOrder=async(req,res)=>{
  let reservedCouponId=null;
  let orderCreated=false;
  try{
    const {shippingAddress,paymentMethod="COD",couponCode}=req.body;

    if(!["COD","Card","UPI"].includes(paymentMethod)){
      return res.status(400).json({
        message:"Select a supported payment method"
      });
    }

    if(paymentMethod!=="COD"&&(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)){
      return res.status(503).json({
        message:"Secure online payment is not configured. Please choose cash on delivery or contact support."
      });
    }

    const cart=await Cart.findOne({
      user:req.user.id
    }).populate("items.product");

    if(!cart || cart.items.length===0){
      return res.status(400).json({
        message:"Cart is empty"
      });
    }

    const orderItems=cart.items.map(item=>({
      product:item.product._id,
      name:item.product.name,
      quantity:item.quantity,
      price:item.price,
      shade:item.shade
    }));

    const subtotal=cart.totalAmount;

    const shippingCharge=subtotal>=1000?0:50;

    let discount=0;
    let coupon=null;
    if(couponCode){
      const code=String(couponCode).trim().toUpperCase();
      coupon=await Coupon.findOne({code});
      const now=new Date();
      if(!couponIsAvailable(coupon,now)){
        return res.status(400).json({message:"This coupon is no longer available"});
      }
      if(subtotal<coupon.minimumOrderAmount){
        return res.status(400).json({
          message:`Add ₹${(coupon.minimumOrderAmount-subtotal).toLocaleString("en-IN")} more to use ${coupon.code}`
        });
      }

      discount=coupon.discountType==="percentage"
        ?subtotal*coupon.discountValue/100
        :coupon.discountValue;
      if(coupon.maximumDiscount!=null){
        discount=Math.min(discount,coupon.maximumDiscount);
      }
      discount=Math.min(subtotal,Math.max(0,discount));

      const claimedCoupon=await Coupon.findOneAndUpdate({
        _id:coupon._id,
        status:true,
        expiryDate:coupon.expiryDate,
        $or:[
          {usageLimit:{$exists:false}},
          {usageLimit:null},
          {$expr:{$lt:["$usedCount","$usageLimit"]}}
        ]
      },{$inc:{usedCount:1}},{new:true});
      if(!claimedCoupon){
        return res.status(400).json({message:"This coupon has just become unavailable"});
      }
      reservedCouponId=coupon._id;
    }

    const totalAmount=Math.max(0,subtotal+shippingCharge-discount);

    const order=await Order.create({
      user:req.user.id,
      items:orderItems,
      shippingAddress,
      subtotal,
      shippingCharge,
      discount,
      totalAmount,
      couponCode:coupon?.code,
      paymentStatus:"pending",
      orderStatus:"pending"
    });
    orderCreated=true;

    cart.items=[];
    cart.totalAmount=0;

    await cart.save();

    res.status(201).json({
      message:"Order placed successfully",
      order
    });

  }catch(error){
    if(reservedCouponId&&!orderCreated){
      try{
        await Coupon.updateOne({_id:reservedCouponId,usedCount:{$gt:0}},{$inc:{usedCount:-1}});
      }catch(releaseError){
        console.error("Unable to release coupon reservation:",releaseError.message);
      }
    }
    res.status(500).json({
      message:error.message
    });
  }
};

const cancelMyOrder=async(req,res)=>{
  try{
    const now=new Date();
    const cutoff=new Date(now.getTime()-48*60*60*1000);
    const order=await Order.findOneAndUpdate({
      _id:req.params.id,
      user:req.user.id,
      paymentStatus:{$nin:["paid","refunded"]},
      orderStatus:{$in:["pending","confirmed","processing"]},
      $or:[
        {orderStatus:"pending"},
        {confirmedAt:{$gte:cutoff}},
        {confirmedAt:{$exists:false},createdAt:{$gte:cutoff}}
      ]
    },{
      $set:{
        orderStatus:"cancelled",
        cancelledAt:now
      }
    },{returnDocument:"after"});

    if(!order){
      const existingOrder=await Order.findOne({
        _id:req.params.id,
        user:req.user.id
      }).select("orderStatus paymentStatus confirmedAt createdAt").lean();

      if(!existingOrder){
        return res.status(404).json({message:"Order not found"});
      }
      if(["paid","refunded"].includes(existingOrder.paymentStatus)){
        return res.status(409).json({message:"Paid orders cannot be cancelled online. Please contact support."});
      }
      if(existingOrder.orderStatus==="cancelled"){
        return res.status(409).json({message:"This order has already been cancelled"});
      }
      if(!["pending","confirmed","processing"].includes(existingOrder.orderStatus)){
        return res.status(409).json({message:"This order can no longer be cancelled"});
      }

      const confirmedAt=existingOrder.confirmedAt||existingOrder.createdAt;
      const confirmedTime=confirmedAt?new Date(confirmedAt).getTime():NaN;
      if(existingOrder.orderStatus!=="pending"
        &&(!Number.isFinite(confirmedTime)||now.getTime()-confirmedTime>48*60*60*1000)){
        return res.status(409).json({message:"The 48-hour cancellation window has ended"});
      }
      return res.status(409).json({message:"The order could not be cancelled. Refresh and try again."});
    }

    if(order.couponCode){
      const releasedCoupon=await Coupon.findOneAndUpdate({
        code:order.couponCode,
        usedCount:{$gt:0}
      },{$inc:{usedCount:-1}},{returnDocument:"after"});
      if(!releasedCoupon&&await Coupon.exists({code:order.couponCode})){
        console.error(`Unable to restore coupon usage for cancelled order ${order._id}`);
        return res.status(500).json({
          message:"The order was cancelled, but its coupon usage could not be restored. Please contact support.",
          order
        });
      }
    }

    res.json({
      message:"Order cancelled successfully",
      order
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const getMyOrders=async(req,res)=>{
  try{
    const orders=await Order.find({
      user:req.user.id
    }).sort({createdAt:-1}).populate("items.product");

    const orderIds=orders.map(order=>order._id);
    const payments=await Payment.find({
      user:req.user.id,
      order:{$in:orderIds}
    }).sort({createdAt:-1}).lean();
    const latestPayments=new Map();
    payments.forEach(payment=>{
      if(!latestPayments.has(payment.order.toString())){
        latestPayments.set(payment.order.toString(),payment);
      }
    });

    res.json(orders.map(order=>{
      const payment=latestPayments.get(order._id.toString());
      return {
        ...order.toObject(),
        paymentMethod:payment?.method,
        paidAt:payment?.paidAt,
        transactionId:payment?.transactionId
      };
    }));

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getAllOrders=async(req,res)=>{
  try{
    const orders=await Order.find()
      .populate("user","name email")
      .populate("items.product","name");

    const orderIds=orders.map(order=>order._id);
    const payments=await Payment.find({
      order:{$in:orderIds}
    }).sort({createdAt:-1}).lean();
    const latestPayments=new Map();
    payments.forEach(payment=>{
      if(!latestPayments.has(payment.order.toString())){
        latestPayments.set(payment.order.toString(),payment);
      }
    });

    res.json(orders.map(order=>{
      const payment=latestPayments.get(order._id.toString());
      return {
        ...order.toObject(),
        paymentMethod:payment?.method
      };
    }));

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const markCODPaymentSuccessful=async(req,res)=>{
  try{
    const order=await Order.findById(req.params.id);
    if(!order){
      return res.status(404).json({message:"Order not found"});
    }
    if(order.paymentStatus==="paid"){
      return res.json({message:"Payment is already marked successful",order});
    }
    if(order.paymentStatus!=="pending"){
      return res.status(409).json({message:"Only pending payments can be marked successful"});
    }
    if(order.orderStatus==="cancelled"){
      return res.status(409).json({message:"Cancelled orders cannot be marked as paid"});
    }

    const pendingPayment=await Payment.findOne({
      order:order._id,
      method:"COD",
      status:"pending"
    }).sort({createdAt:-1});
    if(!pendingPayment){
      return res.status(409).json({message:"Only an existing pending cash-on-delivery payment can be marked successful"});
    }

    const paidOrder=await Order.findOneAndUpdate({
      _id:order._id,
      paymentStatus:"pending",
      orderStatus:{$ne:"cancelled"}
    },{
      $set:{paymentStatus:"paid"}
    },{returnDocument:"after"});
    if(!paidOrder){
      const currentOrder=await Order.findById(order._id);
      if(currentOrder?.paymentStatus==="paid"){
        return res.json({message:"Payment is already marked successful",order:currentOrder});
      }
      return res.status(409).json({message:"This order can no longer be marked as paid"});
    }

    const successfulPayment=await Payment.findOneAndUpdate({
      _id:pendingPayment._id,
      status:"pending"
    },{
      $set:{status:"success",paidAt:new Date()}
    },{returnDocument:"after"});
    if(!successfulPayment){
      await Order.updateOne({
        _id:order._id,
        paymentStatus:"paid",
        orderStatus:{$ne:"cancelled"}
      },{$set:{paymentStatus:"pending"}});
      return res.status(409).json({message:"The COD payment record changed before it could be updated. Refresh and try again."});
    }

    res.json({
      message:"COD payment marked successful",
      order:paidOrder,
      payment:successfulPayment
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const updateOrderStatus=async(req,res)=>{
  try{
    const {orderStatus}=req.body;
    const order=await Order.findById(req.params.id);

    if(!order){
      return res.status(404).json({
        message:"Order not found"
      });
    }

    if(orderStatus==="confirmed"&&!order.confirmedAt){
      order.confirmedAt=new Date();
    }
    if(orderStatus==="cancelled"&&order.orderStatus!=="cancelled"){
      order.cancelledAt=new Date();
    }
    order.orderStatus=orderStatus;
    await order.save();

    res.json({
      message:"Order status updated",
      order
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createOrder,
  cancelMyOrder,
  getMyOrders,
  getAllOrders,
  markCODPaymentSuccessful,
  updateOrderStatus
};