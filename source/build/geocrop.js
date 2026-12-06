// cos-corrected crop: node geocrop.js img lonW latN lonE latS out outW
const sharp=require('sharp');
module.exports=async function geocrop(img,lw,ln,le,ls,out,ow=720,q=84){
  const s=sharp(img,{limitInputPixels:false});const m=await s.metadata();
  const px=l=>Math.round((l+180)/360*m.width),py=l=>Math.round((90-l)/180*m.height);
  const left=px(lw),top=py(ln),width=px(le)-left,height=py(ls)-top;
  const mid=(ln+ls)/2*Math.PI/180;const oh=Math.round(ow*(ln-ls)/((le-lw)*Math.cos(mid)));
  await s.extract({left,top,width,height}).resize({width:ow,height:oh,fit:'fill',kernel:'lanczos3'}).sharpen({sigma:0.6}).jpeg({quality:q,mozjpeg:true}).toFile(out);
  return {w:ow,h:oh,srcW:width,srcH:height};
};
if(require.main===module){const a=process.argv.slice(2);module.exports(a[0],+a[1],+a[2],+a[3],+a[4],a[5],+(a[6]||720)).then(r=>console.log(a[5],JSON.stringify(r)))}
