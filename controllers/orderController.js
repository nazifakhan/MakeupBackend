const Order=require("../models/Order");
const Cart=require("../models/Cart");

const createOrder=async(req,res)=>{
  try{
    const {shippingAddress}=req.body;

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

    const totalAmount=subtotal+shippingCharge;

    const order=await Order.create({
      user:req.user.id,
      items:orderItems,
      shippingAddress,
      subtotal,
      shippingCharge,
      discount:0,
      totalAmount,
      paymentStatus:"pending",
      orderStatus:"pending"
    });

    cart.items=[];
    cart.totalAmount=0;

    await cart.save();

    res.status(201).json({
      message:"Order placed successfully",
      order
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getMyOrders=async(req,res)=>{
  try{
    const orders=await Order.find({
      user:req.user.id
    }).populate("items.product");

    res.json(orders);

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

    res.json(orders);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const updateOrderStatus=async(req,res)=>{
  try{
    const {orderStatus}=req.body;

    const order=await Order.findByIdAndUpdate(
      req.params.id,
      {orderStatus},
      {new:true}
    );

    if(!order){
      return res.status(404).json({
        message:"Order not found"
      });
    }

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
  getMyOrders,
  getAllOrders,
  updateOrderStatus
};