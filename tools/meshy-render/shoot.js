// usage: node shoot.js jobs.json   jobs: [{m, out, size, yaw, pitch, roll, elev, pad, exp}]
const {chromium}=require('playwright'); const fs=require('fs'); const http=require('http'); const path=require('path');
const root=__dirname;
const types={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary'};
const srv=http.createServer((q,s)=>{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});s.end(d);});}).listen(0,'127.0.0.1');
srv.on('listening',async()=>{
  const port=srv.address().port;
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  for(const j of JSON.parse(fs.readFileSync(process.argv[2]))){
    const pg=await b.newPage();
    pg.on('console',m=>{if(m.type()==='error')console.log('console',m.text())});
    const qs=new URLSearchParams(Object.fromEntries(Object.entries(j).filter(([k])=>k!=='out'))).toString();
    await pg.goto(`http://127.0.0.1:${port}/render.html?${qs}`);
    await pg.waitForFunction('window.__done===true',null,{timeout:300000});
    const err=await pg.evaluate('window.__err'); if(err){console.log(j.out,'ERR',err);await pg.close();continue;}
    const png=await pg.evaluate('window.__png');
    fs.writeFileSync(j.out,Buffer.from(png.split(',')[1],'base64')); console.log('ok',j.out); await pg.close();
  }
  await b.close(); srv.close();
});
