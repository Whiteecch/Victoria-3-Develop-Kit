"""补入本机安装版的脚本记录，生成独立快照，不改原档。"""
from clause import *
from taxonomy import *
from pathlib import Path
import argparse,sqlite3,base64,gzip,csv,os
here=Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('game',type=Path,help='游戏安装目录或 game')
p.add_argument('version',help='输入实际版本，例如 1.15.3')
p.add_argument('output',type=Path,help='全新输出目录')
a=p.parse_args();inp=a.game/'game' if (a.game/'game/common').exists() else a.game
if not (inp/'common').is_dir():p.error('路径下找不到 common')
if a.output.exists() and any(a.output.iterdir()):p.error('请使用空目录')
a.output.mkdir(exist_ok=True,parents=True)
con=sqlite3.connect(here.parent/'07-结构化数据/设定库.sqlite3')
con.row_factory=sqlite3.Row
records=[dict(r) for r in con.execute('select * from entry')]
for r in records:r['fields']=json.loads(r['fields'])
known={(r['kind'],r['id']):r['name'] for r in records if r['layer']=='原版'}
edges=[list(row) for row in con.execute('select * from relation')];con.close()
loc={}
for f in (inp/'localization/simp_chinese').rglob('*.yml'):
 for line in f.read_text(encoding='utf-8-sig',errors='replace').splitlines():
  mat=re.match(r'^\s*([^:#\s]+):\d*\s+"([^"]{1,90})"',line)
  if mat:loc[mat[1]]=mat[2]
logs=[];discovered=set()
aliases={'acceptance_statuses':'acceptance','character_templates':'characters','war_goal_types':'war_goals','discrimination_traits':'culture_traits','discrimination_trait_groups':'culture_families'}
def append(rel,rows,errors):
 logs.append([rel,len(rows),str(errors)])
 for kind,i,op,data,ln in rows:
  kind=aliases.get(kind,kind)
  if kind not in CATS:CATS[kind]=('15-本机新增目录','00-'+kind)
  item={'layer':'本机原版','source':'本机','version':a.version,'path':rel,'operation':op,'line':ln,'kind':kind,'id':i,'name':loc.get(i,known.get((kind,i),i)),'fields':data if isinstance(data,dict) else dict(value=data)}
  records.append(item);discovered.add((kind,i))
for rel,rows,errors in scan(inp,True):append(rel,rows,errors)
for f in [*sorted((inp/'map_data').glob('*.txt')),*sorted((inp/'common').glob('*.txt'))]:
 if f.parent==inp/'common':continue
 data,errors=parse(f.read_text(encoding='utf-8-sig',errors='replace'))
 append(f.relative_to(inp).as_posix(),[('map_'+f.stem,f.stem,'文件',compact(data),1)],errors)
with (a.output/'本机定义.jsonl').open('w',encoding='utf8') as f:
 for r in records:
  if r['layer']=='本机原版':f.write(json.dumps(r,ensure_ascii=False)+'\n')
for name,head,data in [('文件核对',['来源','条数','解析提示'],logs),('缺口补充',['类别','键','状态'],([k,i,'本机新增' if (k,i) not in known else '公开表未在本机同类找到'] for k,i in sorted(discovered^set(known))))]:
 with (a.output/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:writer=csv.writer(f);writer.writerow(head);writer.writerows(data)
packed=base64.b64encode(gzip.compress(json.dumps(dict(records=records,types=CATS,edges=edges),ensure_ascii=False,separators=(',',':')).encode(),compresslevel=4)).decode()
template=(here/'browser.html').read_text(encoding='utf-8-sig').replace('离线只读','本机对照 · 关系沿用公开快照')
(a.output/'本机对照.html').write_text(template.replace('__PAYLOAD__',packed),encoding='utf8')
print(len(logs),'个输入文件，',len(discovered),'个本机类型与键组合。核对 CSV 后再使用。')
