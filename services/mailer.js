const nodemailer=require("nodemailer");

const formatINR=value=>`₹${Number(value||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}`;

const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  "\"":"&quot;",
  "'":"&#39;"
}[char]));

const storeUrl=(path,query={})=>{
  const base=process.env.FRONTEND_URL||"http://localhost:5173";
  const url=new URL(path,base);
  Object.entries(query).forEach(([key,value])=>url.searchParams.set(key,String(value)));
  return url.toString();
};

const emailLayout=(preview,content)=>`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    @media screen and (max-width:600px) {
      .email-shell { width:100% !important; }
      .email-content { padding:24px 18px !important; }
      .email-items th,.email-items td { padding:8px 5px !important; font-size:12px !important; }
    }
  </style>
</head>
<body style="margin:0;background:#f7f1f4;font-family:Arial,Helvetica,sans-serif;color:#352333">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f1f4;padding:28px 12px">
    <tr><td align="center">
      <table class="email-shell" role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #ead9e1;border-radius:12px;overflow:hidden">
        <tr><td style="padding:24px;text-align:center;background:#a42359;color:#ffffff">
          <div style="font-family:Georgia,serif;font-size:28px;font-weight:bold;letter-spacing:1px">Glamora</div>
          <div style="margin-top:5px;font-size:10px;letter-spacing:2px">BEAUTY REDEFINED</div>
        </td></tr>
        <tr><td class="email-content" style="padding:30px">${content}</td></tr>
        <tr><td style="padding:18px 24px;text-align:center;background:#fbf6f8;color:#806b76;font-size:12px">
          Made for beauty, with care · <a href="${escapeHtml(storeUrl("/"))}" style="color:#a42359">Visit Glamora</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const getTransporter=()=>{
  if(!process.env.SMTP_HOST || !process.env.SMTP_FROM){
    console.warn("Email notification skipped: SMTP_HOST and SMTP_FROM are required.");
    return null;
  }

  const port=Number(process.env.SMTP_PORT||587);
  if(process.env.SMTP_HOST==="smtp.gmail.com"&&(!process.env.SMTP_USER||!process.env.SMTP_PASS)){
    console.warn("Email notification skipped: Gmail SMTP_USER and SMTP_PASS (Google App Password) are required.");
    return null;
  }
  return nodemailer.createTransport({
    host:process.env.SMTP_HOST,
    port,
    secure:process.env.SMTP_SECURE==="true",
    auth:process.env.SMTP_USER?{
      user:process.env.SMTP_USER,
      pass:process.env.SMTP_PASS
    }:undefined
  });
};

const sendEmail=async({to,subject,html})=>{
  try{
    const transporter=getTransporter();
    if(!transporter) return false;
    await transporter.sendMail({
      from:process.env.SMTP_FROM,
      to,
      subject,
      html
    });
    return true;
  }catch(error){
    console.error("Email notification failed:",error.message);
    return false;
  }
};

const sendRegistrationConfirmation=async(user)=>{
  const websiteUrl=storeUrl("/");
  return sendEmail({
    to:user.email,
    subject:"Welcome to Glamora",
    html:emailLayout("Welcome to Glamora. Your beauty journey starts here.",`
      <h1 style="margin:0 0 16px;color:#a42359;font-family:Georgia,serif;font-size:27px">Welcome, ${escapeHtml(user.name)}!</h1>
      <p style="margin:0 0 22px;font-size:15px;line-height:1.7">Your Glamora account is ready. We’re delighted to be part of your beauty journey. Explore carefully curated beauty favorites and find something that feels like you.</p>
      <p style="margin:0 0 26px;text-align:center"><a href="${escapeHtml(websiteUrl)}" style="display:inline-block;padding:14px 24px;border-radius:7px;background:#b42362;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none">Explore Glamora</a></p>
      <p style="margin:0;color:#806b76;font-size:13px;line-height:1.6">With love,<br><strong style="color:#a42359">Glamora Beauty</strong></p>
    `)
  });
};

const sendLoginConfirmation=async(user)=>{
  return sendEmail({
    to:user.email,
    subject:"New sign-in to your Glamora account",
    html:`<div style="font-family:Arial,sans-serif;color:#352333;max-width:560px;margin:auto"><h1 style="color:#a42359">You’re signed in</h1><p>Hi ${escapeHtml(user.name)}, your Glamora account was just accessed successfully.</p><p>If this wasn’t you, please reset your password and contact support.</p><p style="color:#8e1e4c">With love,<br/>Glamora Beauty</p></div>`
  });
};

const sendPasswordResetEmail=async(user,token)=>{
  const resetUrl=storeUrl("/reset-password",{token});
  return sendEmail({
    to:user.email,
    subject:"Reset your Glamora password",
    html:emailLayout("Reset your Glamora password.",`
      <h1 style="margin:0 0 16px;color:#a42359;font-family:Georgia,serif;font-size:27px">Reset your password</h1>
      <p style="margin:0 0 22px;font-size:15px;line-height:1.7">Hi ${escapeHtml(user.name)}, we received a request to reset your Glamora password. Use the button below within one hour to choose a new password.</p>
      <p style="margin:0 0 26px;text-align:center"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:14px 24px;border-radius:7px;background:#b42362;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none">Reset my password</a></p>
      <p style="margin:0;color:#806b76;font-size:13px;line-height:1.6">If you didn’t request a password reset, you can safely ignore this email.</p>
    `)
  });
};

const sendOrderConfirmation=async({user,order})=>{
  const rows=(order.items||[]).map(item=>`<tr>
    <td style="padding:11px 8px;border-bottom:1px solid #f0dfe8">${escapeHtml(item.name)}${item.shade?`<br><span style="color:#806b76;font-size:12px">Shade: ${escapeHtml(item.shade)}</span>`:""}</td>
    <td style="padding:11px 8px;border-bottom:1px solid #f0dfe8;text-align:center">${Number(item.quantity)}</td>
    <td style="padding:11px 8px;border-bottom:1px solid #f0dfe8;text-align:right">${formatINR(Number(item.price))}</td>
    <td style="padding:11px 8px;border-bottom:1px solid #f0dfe8;text-align:right">${formatINR(Number(item.price)*Number(item.quantity))}</td>
  </tr>`).join("");
  const orderDate=new Date(order.createdAt||Date.now()).toLocaleString("en-IN",{
    dateStyle:"medium",
    timeStyle:"short",
    timeZone:"Asia/Kolkata"
  });
  const trackUrl=storeUrl("/orders",{order:order._id});
  return sendEmail({
    to:user.email,
    subject:`Glamora order confirmation · ${order._id}`,
    html:emailLayout("Your Glamora order is confirmed.",`
      <h1 style="margin:0 0 10px;color:#a42359;font-family:Georgia,serif;font-size:26px">Your order is confirmed</h1>
      <p style="margin:0 0 22px;color:#806b76;font-size:14px;line-height:1.6">Hi ${escapeHtml(user.name)}, thank you for shopping with Glamora.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;border-collapse:collapse">
        <tr><td style="padding:7px 0;color:#806b76;font-size:13px">Order ID</td><td style="padding:7px 0;text-align:right;color:#352333;font-size:13px;font-weight:bold">${escapeHtml(order._id)}</td></tr>
        <tr><td style="padding:7px 0;color:#806b76;font-size:13px">Order date</td><td style="padding:7px 0;text-align:right;color:#352333;font-size:13px">${escapeHtml(orderDate)}</td></tr>
        <tr><td style="padding:7px 0;color:#806b76;font-size:13px">Payment status</td><td style="padding:7px 0;text-align:right;color:#352333;font-size:13px;text-transform:capitalize">${escapeHtml(order.paymentStatus||"pending")}</td></tr>
      </table>
      <table class="email-items" role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
        <thead><tr style="background:#fbf1f6;color:#633047">
          <th style="padding:10px 8px;text-align:left;font-size:12px">Product</th>
          <th style="padding:10px 8px;text-align:center;font-size:12px">Qty</th>
          <th style="padding:10px 8px;text-align:right;font-size:12px">Price</th>
          <th style="padding:10px 8px;text-align:right;font-size:12px">Amount</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin:18px 0 25px;text-align:right;color:#352333;font-size:17px"><strong>Total: ${formatINR(order.totalAmount)}</strong></p>
      <p style="margin:0 0 25px;text-align:center"><a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:14px 26px;border-radius:7px;background:#b42362;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none">Track My Order</a></p>
      <p style="margin:0;color:#806b76;font-size:13px;line-height:1.6">You can sign in to your Glamora account to view your order progress at any time.</p>
    `)
  });
};

module.exports={
  sendRegistrationConfirmation,
  sendLoginConfirmation,
  sendPasswordResetEmail,
  sendOrderConfirmation
};
