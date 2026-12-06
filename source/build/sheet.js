// contact sheet: node sheet.js out.jpg cols file1 file2 ...
const sharp=require('sharp');
(async()=>{const [,,out,cols,...files]=process.argv;const W=380,pad=6;const imgs=[];
for(const f of files){const b=await sharp(f,{limitInputPixels:false}).resize({width:W}).jpeg().toBuffer();const m=await sharp(b).metadata();imgs.push({b,h:m.height})}
const c=+cols;const rows=Math.ceil(imgs.length/c);const rh=[];for(let r=0;r<rows;r++)rh.push(Math.max(...imgs.slice(r*c,r*c+c).map(i=>i.h)));
const H=rh.reduce((a,b)=>a+b+pad,pad);const comp=[];let y=pad;for(let r=0;r<rows;r++){for(let k=0;k<c;k++){const i=imgs[r*c+k];if(i)comp.push({input:i.b,left:pad+k*(W+pad),top:y})}y+=rh[r]+pad}
await sharp({create:{width:pad+c*(W+pad),height:H,channels:3,background:'#888'}}).composite(comp).jpeg({quality:80}).toFile(out);console.log(out)})();
