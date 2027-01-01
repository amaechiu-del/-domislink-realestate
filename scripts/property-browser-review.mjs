import {createServer} from "node:http";
import {readFileSync,statSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {spawn} from "node:child_process";
export async function browserReview(dispatch){
 const root=resolve(".open-next/assets");
 const mime={".js":"text/javascript",".css":"text/css",".html":"text/html",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".woff2":"font/woff2",".svg":"image/svg+xml"};
 const server=createServer(async(req,res)=>{try{
   const path=new URL(req.url,"http://localhost").pathname;
   const file=resolve(root,"."+decodeURIComponent(path));
   if(file.startsWith(root+sep)&&mime[extname(file)]){
    try{if(statSync(file).isFile()){res.writeHead(200,{"content-type":mime[extname(file)]});return res.end(readFileSync(file))}}catch{}
   }
   const body=req.method==="GET"||req.method==="HEAD"?undefined:Buffer.concat(await Array.fromAsync(req));
   const headersIn={"accept":req.headers.accept||"*/*"};
   if(req.headers["content-type"])headersIn["content-type"]=req.headers["content-type"];
   // Browser is served from ephemeral localhost; translate that exact fixture origin only.
   if(req.headers.origin)headersIn.origin=req.headers.origin==="http://127.0.0.1:"+server.address().port?"https://properties.domislink.com":req.headers.origin;
   const answer=await dispatch(req.url,{method:req.method,headers:headersIn,body});
   const headers=Object.fromEntries(answer.headers);
   delete headers["content-length"];delete headers["content-encoding"];
   if(headers.location?.startsWith("https://properties.domislink.com"))headers.location=headers.location.replace("https://properties.domislink.com","");
   res.writeHead(answer.status,headers);res.end(Buffer.from(await answer.arrayBuffer()))
  }catch{res.writeHead(500);res.end("Local acceptance failed")}
 });
 try{
  await new Promise((ok,fail)=>server.listen(0,"127.0.0.1",ok).on("error",fail));
  const address=server.address(),url="http://127.0.0.1:"+address.port;
  const status=await new Promise((ok,fail)=>{const child=spawn("python",["scripts/property-browser-review.py",url],{stdio:"inherit"});child.on("error",fail);child.on("exit",ok)});
  if(status!==0)throw Error("Property browser review failed");
 }finally{await new Promise(ok=>server.close(ok))}
}
