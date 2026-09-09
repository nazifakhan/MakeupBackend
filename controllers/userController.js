const User=require("../models/User");

const getUsers=async(req,res)=>{
  try{
    const users=await User.find().select("-password");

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

    const user=await User.findByIdAndUpdate(
      req.params.id,
      {
        name,
        phone,
        addresses
      },
      {new:true}
    ).select("-password");

    if(!user){
      return res.status(404).json({
        message:"User not found"
      });
    }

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
  getUsers,
  getUserById,
  updateUser,
  deleteUser
};