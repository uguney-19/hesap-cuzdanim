const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const t={'.html':'text/html','.png':'image/png','.woff2':'font/woff2'};
const s=http.createServer((q,r)=>{const p=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':t[path.extname(p)]||'application/octet-stream'});r.end(d)})}).listen(0,'127.0.0.1');
s.on('listening',async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1024,height:500},deviceScaleFactor:1});
await pg.goto(`http://127.0.0.1:${s.address().port}/feature.html`);await pg.evaluate(()=>document.fonts.ready);
console.log(await pg.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length+' fonts loaded'));
await pg.locator('.fg').screenshot({path:process.argv[2]});await b.close();s.close();});
