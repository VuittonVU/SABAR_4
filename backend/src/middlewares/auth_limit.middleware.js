const ApiError = require('../utils/apiError');
const windows = new Map();
module.exports = function(req,res,next) {
  const now=Date.now();
  for (const [key,value] of windows) if (value.until <= now) windows.delete(key);
  const key=req.ip;
  if (!windows.has(key) && windows.size >= 10000) return res.status(429).json({success:false,message:'Terlalu banyak permintaan. Coba lagi nanti.'});
  const item=windows.get(key) || {until:now+15*60*1000,count:0};
  item.count++; windows.set(key,item);
  if(item.count>30) return res.status(429).json({success:false,message:'Terlalu banyak percobaan. Tunggu 15 menit.'});
  next();
};
