const couponIsAvailable=(coupon,now=new Date())=>{
  if(!coupon||coupon.status!==true) return false;

  const expiryDate=new Date(coupon.expiryDate);
  if(Number.isNaN(expiryDate.getTime())) return false;
  if(expiryDate.getUTCHours()===0
    &&expiryDate.getUTCMinutes()===0
    &&expiryDate.getUTCSeconds()===0
    &&expiryDate.getUTCMilliseconds()===0){
    expiryDate.setUTCHours(23,59,59,999);
  }

  const hasUsesLeft=coupon.usageLimit==null||coupon.usedCount<coupon.usageLimit;
  return expiryDate>now&&hasUsesLeft;
};

module.exports=couponIsAvailable;
