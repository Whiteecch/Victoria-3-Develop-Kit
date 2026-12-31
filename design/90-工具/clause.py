"""Victoria 3 条目扫描器，保留作用域和同名语句次序；不执行脚本。"""
import re,json,sys
from pathlib import Path
from collections import Counter,defaultdict
lexer=re.compile(r'#[^\r\n]*|"(?:\\.|[^"\\])*"|@\[[^\]]*\]|\{|\}|!=|\?=|>=|<=|==|=|<|>|[^\s{}<=>"#!?]+|[^\s]')
op={'!=','?=','>=','<=','==','=','<','>'}
patch=re.compile(r'^((?:TRY_)?(?:[A-Z_]*INJECT[A-Z_]*|REPLACE[A-Z_]*|DELETE|REMOVE|ADD|REPLACE_OR_CREATE)):(.+)$')
def atom(x):
 if x.startswith('"') and x.endswith('"'):return x[1:-1]
 if re.fullmatch(r'-?(?:0|[1-9]\d*)',x):return int(x)
 if re.fullmatch(r'-?\d*\.\d+',x):return float(x)
 return x
def tokens(text):
 line=1;pos=0
 for m in lexer.finditer(text):
  line+=text.count('\n',pos,m.start())
  k=m.group();pos=m.end()
  if k[0]!='#':yield k,line
  line+=k.count('\n')
def parse(text):
 ts=list(tokens(text));ts.extend([('',0)]*3)
 i=0;errors=[]
 def walk(depth=0):
  nonlocal i
  result=[]
  while ts[i][0]:
   key,line=ts[i];i+=1
   if key=='}':
    if depth: return result
    errors.append((line,'多余右括号'));continue
   if key=='{':result.append(('', '',walk(depth+1),line));continue
   if ts[i][0] not in op:
    result.append(('', '',atom(key),line));continue
   operator=ts[i][0];i+=1
   val=ts[i][0]
   if val=='}' or not val:errors.append((line,'表达式缺值'));continue
   i+=1
   if val=='{':value=walk(depth+1)
   elif ts[i][0]=='{' and val in ('rgb','hsv','hsv360','hex','rgba','vec2','color'):
    i+=1;value=[('$type','=',val,line)]+walk(depth+1)
   else:value=atom(val)
   result.append((key.strip('"'),operator,value,line))
  if depth:errors.append((ts[i-1][1],'缺少右括号'))
  return result
 return walk(),errors
def compact(nodes):
 if not isinstance(nodes,list):return nodes
 if not nodes:return {}
 if all(not k for k,*_ in nodes):return [compact(v) for k,op,v,ln in nodes]
 d={};cnt=Counter()
 for k,op,v,line in nodes:
  k=(k or '$list')+(' '+op if op not in ('=','') else '')
  value=compact(v);cnt[k]+=1
  if cnt[k]==1:d[k]=value
  elif cnt[k]==2:d[k]=[d[k],value]
  else:d[k].append(value)
 # 同级相同键分组时另存顺序，保证 if、add、multiply 能还原相对位置。
 if any(c>1 for c in cnt.values()) and len(cnt)>1:
  d['$order']=[(k or '$list')+(' '+op if op not in ('=','') else '') for k,op,v,line in nodes]
 return d
def scan(root,vanilla=False):
 folders=['common','events','map_data/state_regions','map_data/strategic_regions','map_data/geographic_regions','map_data/province_terrains','map_data/ports','decisions','history']
 for folder in folders:
  for f in sorted((root/folder).rglob('*.txt')):
   if f.name.startswith('_') or f.stat().st_size==0:continue
   rel=f.relative_to(root).as_posix()
   kind=f.parent.relative_to(root).as_posix().split('/')
   typ=kind[1] if kind[0] in ('common','map_data') and len(kind)>1 else kind[0]
   if typ in ('technology','history') and len(kind)>2:typ=kind[2] if typ=='technology' else 'history_'+kind[2]
   nodes,err=parse(f.read_text(encoding='utf-8-sig',errors='replace'))
   rows=[]
   for k,operator,val,line in nodes:
    if not k:
     err.append((line,'顶层独立值 '+str(val)[:80]));continue
    if k=='namespace':continue
    m=patch.match(k);mode,key=m.groups() if m else ('定义',k)
    if key.startswith('@'):mode='常量'
    if typ=='defines' and isinstance(val,list):
     for sub,_,v,ln in val:
      rows.append((typ,key+'.'+sub,'参数',compact(v),ln))
    else:rows.append((typ,key,mode,compact(val),line))
   yield rel,rows,err
if __name__=='__main__':
 import argparse
 ap=argparse.ArgumentParser(description='离线扫描本机原版游戏 game 目录或模组目录，输出在独立位置，不改变现有快照。')
 ap.add_argument('root',type=Path);ap.add_argument('out',type=Path)
 opt=ap.parse_args()
 if not (opt.root/'common').is_dir():ap.error('请提供含 common 的目录')
 opt.out.mkdir(exist_ok=True,parents=True)
 import csv
 with (opt.out/'定义.jsonl').open('w',encoding='utf8') as out,(opt.out/'扫描.csv').open('w',encoding='utf-8-sig',newline='') as log:
  writer=csv.writer(log);writer.writerow(['来源','条数','解析提示'])
  for rel,rows,err in scan(opt.root):
   for typ,key,mode,fields,line in rows:
    out.write(json.dumps(dict(kind=typ,id=key,operation=mode,fields=fields,source=rel,line=line),ensure_ascii=False)+'\n')
   writer.writerow([rel,len(rows),str(err)])
