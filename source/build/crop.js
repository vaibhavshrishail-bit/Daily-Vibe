// usage: node crop.js <img> <lonW> <latN> <lonE> <latS> <out> [outWidth]
const sharp=require('sharp');
const [,, img, lw, ln, le, ls, out, ow] = process.argv;
(async()=>{
  const s=sharp(img,{limitInputPixels:false}); const m=await s.metadata();
  const px=(lon)=>Math.round((+lon+180)/360*m.width), py=(lat)=>Math.round((90-(+lat))/180*m.height);
  const left=px(lw), top=py(ln), width=px(le)-left, height=py(ls)-top;
  let p=s.extract({left,top,width,height});
  if(ow) p=p.resize({width:+ow,kernel:'lanczos3'});
  await p.jpeg({quality:86}).toFile(out); console.log(out,width,height);
})();
