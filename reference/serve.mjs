import http from 'node:http'
import {readFile} from 'node:fs/promises'
const files=['index.html','style.css','app.js','snapshot.js','ledger.js','market.json']
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'}
const server=http.createServer(async(req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!files.includes(file))return res.writeHead(404).end()
 try{
 const bytes=await readFile(new URL((file.endsWith('.json')?'../inputs/':'./')+file,import.meta.url))
 res.writeHead(200,{'Content-Type':types[file.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-cache'}).end(bytes)
 }catch{res.writeHead(500).end('Missing resource')}
})
server.requestTimeout=10000
server.listen(Number(process.argv[2]??4176),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))