const mongoose=require("mongoose");
const Review=require("../models/Review");
const Product=require("../models/Product");
const Order=require("../models/Order");

const refreshProductRating=async(productId)=>{
  const [summary]=await Review.aggregate([
    {$match:{product:new mongoose.Types.ObjectId(productId),status:{$ne:"rejected"}}},
    {$group:{_id:"$product",average:{$avg:"$rating"},count:{$sum:1}}}
  ]);
  await Product.updateOne({_id:productId},{
    $set:{
      rating:summary?Number(summary.average.toFixed(1)):0,
      totalReviews:summary?.count||0
    }
  });
};

const createReview=async(req,res)=>{
  try{
    const {product,rating,comment,images}=req.body;
    const productId=String(product||"");
    const parsedRating=Number(rating);
    const text=typeof comment==="string"?comment.trim():"";

    if(!mongoose.Types.ObjectId.isValid(productId)){
      return res.status(400).json({message:"Select a valid product to review"});
    }
    if(!Number.isInteger(parsedRating)||parsedRating<1||parsedRating>5||!text||text.length>1000){
      return res.status(400).json({message:"Enter a rating from 1 to 5 and a comment of up to 1,000 characters"});
    }

    const existingProduct=await Product.exists({_id:productId});
    if(!existingProduct){
      return res.status(404).json({message:"Product not found"});
    }

    const purchased=await Order.exists({
      user:req.user.id,
      orderStatus:{$ne:"cancelled"},
      "items.product":productId
    });
    if(!purchased){
      return res.status(403).json({message:"You can only review products from your orders"});
    }

    const existingReview=await Review.findOne({product:productId,user:req.user.id});
    if(existingReview&&existingReview.status!=="rejected"){
      return res.status(409).json({message:"You have already submitted a review for this product"});
    }

    if(existingReview){
      existingReview.rating=parsedRating;
      existingReview.comment=text;
      existingReview.images=images;
      existingReview.status="approved";
      await existingReview.save();
      await refreshProductRating(productId);
      return res.json({
        message:"Your review is live",
        review:existingReview
      });
    }

    const review=await Review.create({
      product:productId,
      user:req.user.id,
      rating:parsedRating,
      comment:text,
      images,
      status:"approved"
    });
    await refreshProductRating(productId);

    res.status(201).json({
      message:"Your review is live",
      review
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getMyReviews=async(req,res)=>{
  try{
    const reviews=await Review.find({user:req.user.id})
      .select("product status rating comment updatedAt")
      .lean();
    res.json(reviews);
  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const getProductReviews=async(req,res)=>{
  try{
    const reviews=await Review.find({
      product:req.params.productId,
      status:{$ne:"rejected"}
    }).populate("user","name");

    res.json(reviews);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteMyReview=async(req,res)=>{
  try{
    const review=await Review.findOneAndDelete({
      _id:req.params.id,
      user:req.user.id
    });

    if(!review){
      return res.status(404).json({message:"Your review was not found"});
    }

    await refreshProductRating(review.product);

    res.json({
      message:"Your review was deleted"
    });
  }catch(error){
    res.status(500).json({message:error.message});
  }
};

const getAllReviews=async(req,res)=>{
  try{
    const reviews=await Review.find()
      .populate("user","name email")
      .populate("product","name");

    res.json(reviews);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createReview,
  getMyReviews,
  deleteMyReview,
  getProductReviews,
  getAllReviews
};