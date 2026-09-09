const Review=require("../models/Review");
const Product=require("../models/Product");

const createReview=async(req,res)=>{
  try{
    const {product,rating,comment,images}=req.body;

    const review=await Review.create({
      product,
      user:req.user.id,
      rating,
      comment,
      images
    });

    res.status(201).json({
      message:"Review submitted",
      review
    });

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
      status:"approved"
    }).populate("user","name");

    res.json(reviews);

  }catch(error){
    res.status(500).json({
      message:error.message
    });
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

const updateReviewStatus=async(req,res)=>{
  try{
    const {status}=req.body;

    const review=await Review.findByIdAndUpdate(
      req.params.id,
      {status},
      {new:true}
    );

    if(!review){
      return res.status(404).json({
        message:"Review not found"
      });
    }

    res.json({
      message:"Review status updated",
      review
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

const deleteReview=async(req,res)=>{
  try{
    const review=await Review.findByIdAndDelete(req.params.id);

    if(!review){
      return res.status(404).json({
        message:"Review not found"
      });
    }

    res.json({
      message:"Review deleted"
    });

  }catch(error){
    res.status(500).json({
      message:error.message
    });
  }
};

module.exports={
  createReview,
  getProductReviews,
  getAllReviews,
  updateReviewStatus,
  deleteReview
};