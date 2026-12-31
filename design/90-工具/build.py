"""策划数据目录生成器。仅标准库，不执行来源文件。"""
from clause import *
from taxonomy import *
import argparse,csv,base64,hashlib,sqlite3,gzip,os,html,math
from itertools import groupby
HERE=Path(__file__).resolve().parent
args=argparse.ArgumentParser()
args.add_argument('base',type=Path);args.add_argument('res',type=Path);args.add_argument('extra',type=Path);args.add_argument('dest',type=Path)
opt=args.parse_args()
root=opt.dest;A=opt.base/'victoria3-encyclopedia';S=opt.base/'Vic3database/site';H=opt.base/'vic3-compendium/data';R=opt.res;M=opt.base/'Vic3MapCSharp/_Input';X=opt.extra
def j(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def read(p):
 s=p.read_text(encoding='utf-8-sig')
 if p.suffix=='.js':s=s.split('=',1)[1]
 return json.JSONDecoder().raw_decode(s.strip())[0]
def write(p,s):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(s,encoding='utf-8')
def text(v):return j(v) if isinstance(v,(dict,list)) else '' if v is None else str(v)
def csvout(p,header,rows):
 p.parent.mkdir(parents=True,exist_ok=True)
 with p.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(header)
  for row in rows:w.writerow([text(v) for v in row])
def arr(v):return v if isinstance(v,list) else [] if v in (None,{},'') else [v]
def objs(seq):
 if isinstance(seq,dict):return [(key,v) for key,v in seq.items()]
 return [(v.get('id',v.get('key')),v) for v in seq]
def raw_fields(x):
 if not isinstance(x,str) or not x:return x
 st,err=parse(x)
 return compact(st) if not err else {'待核语句':x}
def clean(d):
 if isinstance(d,list):return [clean(x) for x in d]
 if isinstance(d,dict):
  return {k:(raw_fields(v) if k.endswith('_raw') else clean(v)) for k,v in d.items() if k not in {
 'icon','desc','description','desc_zh','desc_en','path','image','definition','bounds','profile','searchNames','background','portrait','loc','href','url','picture','flavor','label','tooltip','original','unlocked','unlock_date','matched_steam','achieved','triggerText','profileTexture'}}
 return d
B='原版';T='Tech & Res';E='旧版参照';U='脚本字典'
ver={'H':'1.15.3','S':'1.15.3','A':'1.15.1','M':'原版地图快照','M+A':'地图快照 / 1.15.1','M+S':'地图快照 / 1.15.3','H+A':'1.15.3 / 1.15.1','H+S':'1.15.3','R':'f199c8f8','D':'1.15.3','V':'1.13.11'}
records=[];db=defaultdict(dict);lookup=defaultdict(dict);audit=[];overrides=[];miss=[];extra_cols={}
def add(layer,k,i,name,source,path,value,mode='条目',line=0):
 assert k in CATS,k
 i=str(i);name=str(name or lookup[k].get(i) or i)
 if isinstance(value,dict): fields=value
 else:fields={'value':value}
 rec=dict(layer=layer,kind=k,id=i,name=name,source=source,version=ver[source],path=path,line=line,operation=mode,fields=fields)
 records.append(rec);db[layer,k][i]=rec
 return rec
def take(k,i,name,code,file,d,mode='结构'):
 return add(B,k,i,name,code,file,clean(d),mode)
def bmap(k):return db[B,k]
def tmap(k):return db[T,k]
def b(k,i):return bmap(k).get(i,{}).get('fields',{})
def nm(k,i):
 for z in [bmap(k),tmap(k),db[E,k]]:
  if i in z:return z[i]['name']
 return lookup[k].get(i,i)
S_MAP={'country':'country_definitions','state-region':'state_regions','strategic-region':'strategic_regions','geographic-region':'geographic_regions','party':'parties','achievement':'achievements','military/navy/modifications':'ship_modifications','military/navy/ships':'ship_types','character':'characters','character/name-pools':'name_pools','company':'company_types','character/traits':'character_traits','law/amendments':'amendments','technology':'technologies','goods':'goods','building':'buildings','event':'events','law':'laws','culture':'cultures','religion':'religions','interest-group':'interest_groups','journal':'journal_entries','decision':'decisions','ideology':'ideologies','military/army/units':'combat_unit_types','military/army/mobilization':'mobilization_options'}
routes=read(S/'seo-meta/meta-vic3.json')['routes']
for url,o in routes.items():
 if '/' not in url:continue
 typ,slug=url.rsplit('/',1)
 if typ in S_MAP and ' · ' in o['t'][0]:
  key=S_MAP[typ]
  if slug.startswith('prestige_good_'):key='prestige_goods'
  lookup[key][slug]=o['t'][0].split(' · ')[0].split(' (')[0].strip()
led=read(H/'ledgers.json');byid={k:{v['id']:v for v in vs} for k,vs in led.items()}
techIds={t['zh']:t['id'] for t in led['technologies']}
assert len(techIds)==len(led['technologies'])
def ids(names):return [techIds.get(x,x) for x in names if x not in ('无','起始科技','开局可用','开局','—','')]
def catK(c):return dict(生产='production',军事='military',社会='society').get(c,c)
for k in ['goods','technologies','political_movements','power_bloc_principles','diplomatic_actions','decrees','state_traits','character_traits','prestige_goods']:
 for i,f in byid[k].items():
  r=f.copy()
  if k=='technologies':
   r['era']='era_'+str(f['era']);r['category']=catK(f['category']);r['unlocking_technologies']=ids(f['prereqs'].split('、'))
   if r.get('modifier')==r.get('unlocks'):r.pop('modifier',None)
  if 'techs' in r:r['unlocking_technologies']=ids(r['techs'].split('、'))
  take(k,i,f['zh'],'H','ledgers.json#'+k,r)
for n,cost in enumerate([7500,10000,12500,15000,17500],1):
 group=[v['id'] for v in led['technologies'] if v['era']==n]
 assert len(group)==[39,38,41,38,23][n-1]
 take('eras','era_'+str(n),'时代 '+str(n),'H+S','ledgers.json#technologies + versions/1.15.3/data-technologies.js#technologyEras',dict(technology_cost=cost,科技数=len(group),科技=group),'分组校核')
eco=read(A/'data.js')
for key,k in [('methods','production_methods'),('groups','production_method_groups'),('buildings','buildings')]:
 for i,d in objs(eco[key]):
  src=byid.get(k,{}).get(i,{})
  f={**d}
  if src:f['台账_1.15.3']=src
  if key=='methods':f['unlocking_technologies']=ids(d['tech'])
  if key=='groups':f['production_methods']=f.pop('methods')
  if key=='buildings':
   f['production_method_groups']=f.pop('groups');f['building_group']=src.get('group_id');f['required_construction']=src.get('construction')
   f['unlocking_technologies']=ids(src.get('techs','').split('、'))
  take(k,i,d['name'],'H+A' if src else 'A','data.js#'+key+(' + ledgers.json#'+k if src else ''),f)
for item in led['buildings']:
 i=item['group_id']
 if i and i not in bmap('building_groups'):take('building_groups',i,item['group'],'H','ledgers.json#buildings',dict(buildings=[v['id'] for v in led['buildings'] if v['group_id']==i]),'由建筑反查')
for name,mapping in [('laws',{'laws':'laws','groups':'law_groups','amendments':'amendments','institutions':'institutions'}),('companies',{'companies':'company_types'}),('military',{'units':'combat_unit_types','options':'mobilization_options','groups':'mobilization_option_groups'})]:
 full=read(A/(name+'-data.js'))
 for key,k in mapping.items():
  for i,v in objs(full[key]):
   q='military_units' if key=='units' else k
   if i.startswith('ship_type_'):k='ship_types'
   elif key=='units':k='combat_unit_types'
   src=byid.get(q,{}).get(i,{})
   f={**v}
   if src:f['台账_1.15.3']=src
   if 'technologies' in f:f['unlocking_technologies']=f.pop('technologies')
   if k=='company_types':
    for u,w in [('buildings','building_types'),('extensions','extension_building_types'),('prestige','possible_prestige_goods')]:f[w]=f.pop(u,[])
   take(k,i,v['name'],'H+A' if src else 'A',name+'-data.js#'+key+(' + ledgers.json#'+q if src else ''),f)
for t in led['military_units']:
 k='ship_types' if t['id'].startswith('ship_type_') else 'combat_unit_types'
 if t['id'] not in bmap(k):take(k,t['id'],t['zh'],'H','ledgers.json#military_units',t)
pop=read(H/'pop_economy.json')
for k,vs in pop.items():
 for v in vs:
  i='wealth_'+str(v['wealth']) if k=='buy_packages' else v['id']
  name=v.get('zh','财富 '+str(v.get('wealth','')))
  take(k,i,name,'H','pop_economy.json#'+k,v)
pd=read(S/'versions/1.15.3/data-pops.js')['popsData']
for v in pd['popTypes']:
 i=v['key'];d=v.copy();d['formula']=raw_fields(d.pop('qualifications_raw',''))
 d['中文解读']=(d.pop('rule_summary',None) or {}).get('zh',{})
 d['公共参数']=pd['defines']
 take('qualifications',i,nm('pop_types',i),'S','versions/1.15.3/data-pops.js#popTypes',d)
for i,v in objs(pd['socialHierarchies']):take('social_hierarchies',i,i,'S','versions/1.15.3/data-pops.js#socialHierarchies',v)
for v in pd['modifiers']:take('qualification_mods',v['id'],v['key'],'S','versions/1.15.3/data-pops.js#modifiers',v)
for src,k in [('character_ideologies','ideologies'),('ig_ideologies','ideologies'),('interest_groups','interest_groups')]:
 for d in read(H/'ideologies_igs.json')[src]:take(k,d['id'],d['zh'],'H','ideologies_igs.json#'+src,{**d,'分类':src})
for d in read(H/'treaty_articles.json'):take('treaty_articles',d['id'],d['zh'],'H','treaty_articles.json',d)
for group,keys in read(H/'defines.json').items():
 for key,val in keys.items():take('defines',group+'.'+key,key,'H','defines.json#'+group,{'value':val})
for src,k in [('jes','journal_entries'),('events','events'),('decisions','decisions')]:
 for d in read(H/'events_jes.json')[src]:
  f=clean(d)
  for o in f.get('options',[]):
   if isinstance(o,dict):o.pop('zh',None);o.pop('en',None)
  take(k,d['id'],lookup[k].get(d['id'],d['zh']),'H','events_jes.json#'+src,f)
for d in read(X/'achievements_status.json'):
 take('achievements',d['id'],d['zh'],'H','achievements_status.json',{k:v for k,v in d.items() if k in ('id','zh','en','file','dlc','start_tags','happ_tags','possible_raw','happened_raw')})
for key,label,rx in [('world_market','世界市场与枢纽','WORLD_MARKET'),('trade_advantage','贸易优势与路线','TRADE_CENTER|TRADE_ROUTE|TRADE_ADVANTAGE'),('tariffs','关税与进出口','TARIFF|IMPORT|EXPORT'),('price','价格与商品','PRICE|GOODS'),('market_share','市场份额与接入','MARKET_SHARE|MARKET_ACCESS')]:
 members={k:v for k,v in read(H/'defines.json')['NEconomy'].items() if re.search(rx,k) and not k.startswith('SLAVE_TRADE')}
 take('trade',key,label,'H','defines.json#NEconomy',dict(参数=members),'参数专题')
for d in read(H/'metrics.json')['all_mods']:
 take('modifier_type_definitions',d['key'],d['zh'],'H','metrics.json#all_mods',d,'修正引用汇总')

culture=read(A/'cultures-data.js');chars=read(A/'characters-data.js');mp=read(A/'map-data.js');geo=read(A/'geopolitics-data.js')
geo['countries']={k:v for k,v in geo['countries'].items() if k not in ('STATE_DISTRICT_OF_COLUMBIA','STATE_NEW_YORK','limit')}
popmap={q['id']:q for q in mp['states']}
resources=read(S/'explorable-real-world-resources/data-regions-vanilla.js')
for k,v in resources.items():
 if k in popmap:lookup['state_regions'][k]=popmap[k]['name']
for key,k in [('traits','culture_traits'),('groups','culture_families'),('religions','religions'),('statuses','acceptance')]:
 for i,d in objs(culture[key]):
  take(k,i,d.get('name',i) if isinstance(d,dict) else d,'A','cultures-data.js#'+key,d)
for i,d in objs(chars['characters']):take('characters',i,d['name'],'A','characters-data.js#characters',d)
for i,d in objs(geo['countries']):take('country_start',i,d['name'],'A','geopolitics-data.js#countries',d)
for d in geo['blocs']:take('blocs',d['leader'],d['name'],'A','geopolitics-data.js#blocs',d)
for k,d in mp['traits'].items():
 if k in bmap('state_traits'):
  r=bmap('state_traits')[k];r['fields']['effects']=d['effects'];r.update(source='H+A',version=ver['H+A'],path=r['path']+' + map-data.js#traits')
for rel,rows,err in scan(M):
 audit.append(('M',rel,len(rows),err))
 for k,i,op,v,line in rows:
  name=lookup[k].get(i,'');src='M';where=rel
  if k=='country_definitions':name=name or chars['countries'].get(i,'')
  if k=='cultures':
   desc=next((q for _,q in objs(culture['cultures']) if q['id']==i),{})
   name=desc.get('name',name);src='M+A';v={'定义':v,'开局统计':clean(desc)};where+=' + cultures-data.js'
  if k=='state_regions':
   src='M+S';v={'底图定义':v,'资源表_1.15.3':resources.get(i,{})};where+=' + data-regions-vanilla.js'
  add(B,k,i,name,src,where,v,'定义摘录',line)
for k,d in lookup.items():
 if k not in ('parties','ship_modifications','name_pools','characters','strategic_regions','geographic_regions','country_definitions','state_regions','amendments','ship_types','ideologies','culture_traits'):continue
 for i,name in d.items():
  if i not in bmap(k) and i not in ('traits','name-pools','amendments','incorporation','calculator'):
   take(k,i,name,'S','seo-meta/meta-vic3.json',{'id':i,'说明':'标题与 ID 索引，未取到完整参数'},'仅索引')
# 历史参照专栏不进入 1.15.x 计算。
for f,pairs in [('ships',{'modifications':'ship_modifications'}),('subjects',{'subjects':'subject_types'}),('plays',{'plays':'diplomatic_plays','warGoals':'war_goals'}),('power_blocs',{'identities':'power_bloc_identities','principleGroups':'power_bloc_principle_groups'}),('religions',{'religions':'religions'})]:
 source=read(X/(f+'.json'))
 for key,k in pairs.items():
  for i,v in objs(source[key]):
   add(E,k,i,lookup[k].get(i) or v.get('name',i),'V',f+'.json#'+key,clean(v),'仅旧版')
for era,cost in sorted(set((v['era'],v.get('eraCost')) for v in read(X/'techs.json')['techs'])):
 add(E,'eras','era_'+str(era),'时代 '+str(era),'V','techs.json#techs',dict(technology_cost=cost),'仅旧版')
# 运行时 API 只提取名称与作用域，不把接口计作游戏实体。
for f,k in [('modifiers','api_modifiers'),('event_scopes','api_scopes'),('on_actions','api_hooks'),('effects','api_effects'),('triggers','api_triggers'),('event_targets','api_targets')]:
 lines=(X/(f+'.log')).read_text(encoding='utf8',errors='replace').splitlines()
 for n,l in enumerate(lines):
  a=re.fullmatch(r'([a-zA-Z_][\w.:-]*):\s*',l) if f in ('modifiers','event_scopes','on_actions') else re.fullmatch(r'#{2,3} ([\w.\-:]+)\s*',l)
  if not a or l.startswith(('Scope Types:','On Action Doc')):continue
  i=a[1];obj={}
  for s in lines[n+1:n+17]:
   if s.startswith(('#','---')) or re.match(r'^[a-z_0-9]+:$',s):break
   if re.match(r'^(Mask|Supported Scopes|Value Type|From Code|Expected Scope|Input Scopes|Output Scopes|Evaluate Triggers|Execute Effects|Change Scopes|Stores Variables|Save Token):',s.strip().replace('*','')):
    x,y=s.strip().replace('*','').split(':',1);obj[x]=y.strip()
  add(U,k,i,i,'D',f+'.log',obj,'接口',n+1)
loc={}
for f in sorted((R/'localization/english').rglob('*.yml')):
 for l in f.read_text(encoding='utf-8-sig',errors='replace').splitlines():
  match=re.match(r'^\s*([^#\s:]+):\d*\s+"(.*)"',l)
  if match:loc[match[1]]=match[2]
names={}
for filename in ['译名.json','生产译名.json']:
 if (HERE/filename).exists():names.update(read(HERE/filename))
for rel,rows,err in scan(R):
 audit.append(('R',rel,len(rows),err))
 for k,i,mode,v,line in rows:
  if k=='history_global' and 'starting_technologies' in rel:k='history_research'
  key=v.get('title','') if isinstance(v,dict) and k=='events' else ''
  en=loc.get(i) or loc.get(str(key)) or loc.get(i+'.t') or ''
  if len(en)>115:en=''
  if k in ('events','history_buildings','history_global','on_actions','named_colors') and not en:en=''
  cn=bmap(k).get(i,{}).get('name') or names.get(i,'')
  if k=='eras':cn='时代 '+i.split('_')[-1]
  if k=='buy_packages':cn='财富 '+i.split('_')[-1]
  if k=='defines' and i.startswith('@'):k='defines'
  if k.startswith('history_'):cn=Path(rel).stem
  r=add(T,k,i,cn or en or i,'R',rel,v,mode,line)
  if en:r['en']=en
  if i in bmap(k):r['match']=bmap(k)[i]['operation']
for p in (R/'gui').glob('*.gui'):
 raw=p.read_text(encoding='utf-8-sig')
 add(T,'gui_files',p.stem,p.stem,'R','gui/'+p.name,{'文本图标':re.findall(r'(?m)^\s*icon\s*=\s*([\w.-]+)',raw),'引用标识':sorted(set(re.findall(r'\bztr_[a-zA-Z_0-9]+',raw)))},'仅索引')
def read_research(tab):
 with (root/'06-专项表/专利与研究'/(tab+'.csv')).open(encoding='utf-8-sig') as fp:return list(csv.DictReader(fp))
for tab,kind,idfield,label,subs in [('部门总表','patent_sectors','部门ID','部门',['公司与专利部门','科技与专利部门','建筑与专利部门']),('研究重心','research_focus','重心ID','重心',['重心部门倍率']),('研究中心项目','research_projects','项目ID','项目',['研究项目部门权重'])]:
 allsub={k:read_research(k) for k in subs}
 for obj in read_research(tab):
  i=obj[idfield]
  for k,rows in allsub.items():obj[k]=[a for a in rows if a[idfield]==i]
  add(T,kind,i,obj[label],'R','06-专项表/专利与研究/'+tab+'.csv',obj,'专题汇总')
from catalog import export
export(globals())
