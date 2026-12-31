const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=file=>fs.readFileSync(file,'utf8');
global.window={};
require('./tech-data.js');
const seed=window.TECH_SEED;
const jsData=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const scenes=Object.fromEntries(['industry','society','space'].map(b=>[b,'data:image/png;base64,'+fs.readFileSync(`assets/${b}.png`,'base64')]));
const icons=seed.techs.map(({id,name,branch})=>({id,name,branch}));
let page=read('src/editor.html');
const pieces={
 CSS:(read('src/editor.css')+'\n'+read('src/victorian.css')).replace('__FOUNDRY__',fs.existsSync('assets/foundry.jpg')?'data:image/jpeg;base64,'+fs.readFileSync('assets/foundry.jpg','base64'):''),
 SEED:'window.TECH_SEED='+jsData(seed)+';',
 ICONS:`window.ICON_LIBRARY=${jsData(icons)};window.SCENES=${jsData(scenes)};\n`+read('icons.js'),
 APP:`(function(){\n${['base','graph','pointer','editor','io'].map(k=>read(`src/${k}.js`)).join('\n;\n')}\n}());`
};
for(const [tag,code] of Object.entries(pieces)){
 if(tag!=='CSS')new Function(code);
 page=page.replace(`/*__${tag}__*/`,()=>code)
}
fs.writeFileSync('科技树编辑器.html',page);
