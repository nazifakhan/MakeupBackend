const normalizePhone=value=>typeof value==="string"?value.replace(/\D/g,""):"";

const phoneConflictFilter=(phone,userId)=>{
  const digits=normalizePhone(phone);
  if(!digits) return null;

  const pattern=`^\\D*${digits.split("").join("\\D*")}\\D*$`;
  return {
    phone:{$regex:pattern},
    ...(userId?{_id:{$ne:userId}}:{})
  };
};

module.exports={normalizePhone,phoneConflictFilter};
