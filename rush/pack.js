// Run from the project root: node rush/pack.js
const fs=require('fs');
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html').replace('<link rel="stylesheet" href="rush/style.css">',()=>{
 const style=read('rush/style.css').replace(/url\((\w+\.png)\)/g,(_,file)=>'url(data:image/png;base64,'+fs.readFileSync('rush/'+file).toString('base64')+')');
 return '<style>'+style+'</style>';
}).replace(/src="(rush\/\w+\.png)"/g,(_,src)=>'src="data:image/png;base64,'+fs.readFileSync(src).toString('base64')+'"')
.replace(/<script src="(rush\/[\w\/]+\.js)"><\/script>/g,(_,src)=>'<script>'+read(src)+'</script>');
if(/(src|href)="rush\//.test(html))throw Error('external dependencies');
fs.writeFileSync('PIXEL RUSH.html',html);
console.log('PIXEL RUSH.html',Buffer.byteLength(html));
