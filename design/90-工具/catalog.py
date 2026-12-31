"""分级导出，按语义生成候选关系与可核对的长表。"""
import re,sqlite3,hashlib
from collections import defaultdict,Counter
from pathlib import Path
def export(g):
 globals().update({k:v for k,v in g.items() if k not in globals() and not k.startswith("_")})
 go()

def mode(k,i):
 a=bmap(k).get(i);r=tmap(k).get(i)
 if not r:return '原版'
 if r['operation']=='定义':return '同键定义' if a else '模组定义'
 if not a:return r['operation']+' · 底表未收录'
 return r['operation']

def vals(k,i,key,old=None):
 a=b(k,i).get(old or key)
 row=tmap(k).get(i)
 if not row:return a
 val=row['fields'].get(key)
 if row['operation'] in ('INJECT','TRY_INJECT'):
  if val is None:return a
  if isinstance(a,list):return a+arr(val)
  if isinstance(a,dict) and isinstance(val,dict):return {**a,**val}
 return val

def allids(k):return sorted(set(bmap(k))|set(tmap(k)))
def src(k,i):
 r=tmap(k).get(i) or bmap(k).get(i)
 if not r:return ''
 return r['source']+' '+r['path']+(':'+str(r['line']) if r['line'] else '')
def where(r):return r['source']+' '+r['path']+(':'+str(r['line']) if r['line'] else '')
def go():
 global edges,unresolved
 edges=set();unresolved=set()
 out=root/'06-专项表';stack=root/'05-叠加核对';outdb=root/'07-结构化数据'
 outdb.mkdir(parents=True,exist_ok=True)
 def table(name,h,rows):csvout(out/(name+'.csv'),h.split('|'),rows)
 def edge(kt,i,rel,tt,x):
  if not isinstance(x,str) or not x or x in ('none','yes','no','—'):return
  if x not in bmap(tt) and x not in tmap(tt):unresolved.add((kt,i,rel,tt,x));return
  edges.add((kt,i,rel,tt,x))
 header=['类型','键','名称','记录方式','原版字段','T&R 字段','参照','模组文件']
 op=[]
 for rec in records:
  if rec['layer']!=T or rec['operation']=='专题汇总':continue
  k=rec['kind'];i=rec['id'];a=bmap(k).get(i)
  op.append([title(k),i,rec['name'],rec['operation'],'、'.join(b(k,i).keys()),'、'.join(rec['fields'].keys()),where(a) if a else '未收录同键',where(rec)])
 csvout(stack/'逐项改动.csv',header,op)
 csvout(stack/'文件解析审计.csv',['来源','文件','定义条数','解析提示'],audit)
 # 主键与异名，不能只用字符串判定跨域关系
 cnt=Counter((r['layer'],r['kind'],r['id']) for r in records)
 csvout(stack/'同层重复声明.csv',['层','类型','键','次数','来源'],([r['layer'],r['kind'],r['id'],cnt[r['layer'],r['kind'],r['id']],where(r)] for r in records if cnt[r['layer'],r['kind'],r['id']]>1))
 # 生产、科技和法律图。使用精确字段建立方向明确的边。
 refrows=[];deck=[]
 for k in ['technologies','buildings','production_methods','laws','amendments','ship_types','combat_unit_types','mobilization_options','decrees','ship_modifications','company_types','prestige_goods','institutions']:
  for i in allids(k):
   for key,ty,relation in [('unlocking_technologies','technologies','需科技'),('unlocking_laws','laws','需法律'),('disallowing_laws','laws','法律排斥'),('unlocking_production_methods','production_methods','方式条件'),('unlocking_principles','power_bloc_principles','需集团原则'),('required_input_goods','goods','必要原料')]:
    for x in arr(vals(k,i,key)):
     if isinstance(x,dict):x=x.get('id')
     if not isinstance(x,str):continue
     edge(k,i,relation,ty,x)
     refrows.append([title(k),i,nm(k,i),relation,x,nm(ty,x),mode(k,i),src(k,i)])
   if k=='technologies':
    deps=arr(vals(k,i,'unlocking_technologies'))
    era=vals(k,i,'era');group=vals(k,i,'category')
    edge(k,i,'所属时代','eras',era)
    deck.append([era,group,i,nm(k,i),mode(k,i),vals('eras',era,'technology_cost'),'; '.join(deps),'、'.join(nm(k,x) for x in deps),src(k,i)])
   if k=='laws':
    edge(k,i,'所属法组','law_groups',vals(k,i,'group'))
    for x in arr(vals(k,i,'institution')):edge(k,i,'关联机构','institutions',x)
   if k=='company_types':
    for key,ty,rel in [('building_types','buildings','经营建筑'),('extension_building_types','buildings','扩张建筑'),('possible_prestige_goods','prestige_goods','名贵商品')]:
     for x in arr(vals(k,i,key)):edge(k,i,rel,ty,x)
   if k=='prestige_goods':edge(k,i,'基品','goods',vals(k,i,'base_good','base_good_id'))
 table('研究/科技与前置','T&R时代|原生类别|科技ID|科技名|叠加方式|T&R时代基础研究费|前置ID|前置名|定位',sorted(deck,key=lambda v:(int((v[0] or 'era_99').split('_')[-1]),v[1] or '',v[2])))
 table('研究/科技法律与解锁','设定类型|设定ID|名称|条件|要求ID|要求名|叠加方式|定位',refrows)
 # 商品端比价
 goods=[]
 for i in allids('goods'):
  v=b('goods',i);r=tmap('goods').get(i,{}).get('fields',{})
  goods.append([i,nm('goods',i),mode('goods',i),v.get('category'),v.get('cost'),r.get('category'),r.get('cost'),vals('goods',i,'cost'),vals('goods',i,'traded_quantity'),vals('goods',i,'prestige_factor'),vals('goods',i,'convoy_cost_multiplier','convoy_mult'),vals('goods',i,'consumption_tax_cost'),vals('goods',i,'local'),src('goods',i)])
 table('经济/市场与贸易参数','分组|经济参数|数值',([v['name'],p,q] for v in bmap('trade').values() for p,q in v['fields']['参数'].items()))
 table('经济/商品价格对照','ID|名称|叠加方式|原类别|原价|模组类别|模组明示价格|候选基价|贸易批量|威望系数|船队倍数|消费税成本|本地品|定位',goods)
 # 发布两种不同粒度，防止一项 PM 在多建筑关联时被重复加总。
 tree=[];buildings=[]
 for i in allids('buildings'):
  bg=vals('buildings',i,'building_group')
  edge('buildings',i,'所属建筑组','building_groups',bg)
  groups=arr(vals('buildings',i,'production_method_groups'))
  buildings.append([i,nm('buildings',i),bg,nm('building_groups',bg),mode('buildings',i),vals('buildings',i,'required_construction'),vals('buildings',i,'ownership_type'),vals('buildings',i,'unlocking_technologies'),groups,src('buildings',i)])
  for g in groups:
   edge('buildings',i,'包含方式组','production_method_groups',g)
   for n,p in enumerate(arr(vals('production_method_groups',g,'production_methods')),1):
    tree.append([i,nm('buildings',i),g,nm('production_method_groups',g),n,p,nm('production_methods',p),mode('production_method_groups',g),mode('production_methods',p)])
 for g in allids('production_method_groups'):
  for p in arr(vals('production_method_groups',g,'production_methods')):edge('production_method_groups',g,'候选方式','production_methods',p)
 table('经济/建筑与建造条件','建筑ID|建筑名|建筑组ID|建筑组|方式|建造成本或变量|所有制键|前置科技|方式组|来源',buildings)
 table('经济/建筑到生产方式','建筑ID|建筑名|方式组ID|方式组|组内序号|生产方式ID|生产方式|组变更|方式变更',tree)
 flows=[];inout=[];tax=[]
 flowRx=re.compile('^(?:goods_(input|output)_(.+)|building_employment_(.+))_add$')
 for i in allids('production_methods'):
  k='production_methods';r=tmap(k).get(i)
  def flow(t,obj,num,layer,usage,basis,source):
   tag=dict(input='投入',output='产出',jobs='岗位')[t]
   target='pop_types' if t=='jobs' else 'goods'
   flows.append([i,nm(k,i),tag,obj,nm(target,obj),num,layer,usage,basis,source])
   if usage!='已被整项替换':edge(k,i,tag,target,obj)
  for field in ('input','output','jobs'):
   for obj,v in b(k,i).get(field,{}).items():
    role='已被整项替换' if r and 'INJECT' not in r['operation'] else '注入前底数' if r else '沿用'
    flow(field,obj,v,B,role,'公开表无缩放层',where(bmap(k)[i]))
  if r:
   for scope,v in r['fields'].items():
    if not scope.endswith('_modifiers') or not isinstance(v,dict):continue
    for scale,values in v.items():
     if not isinstance(values,dict):continue
     for key,val in values.items():
      m=flowRx.fullmatch(key)
      if m:flow(m[1] or 'jobs',m[2] or m[3],val,T,r['operation'],scope+'.'+scale,where(r))
      else:tax.append([i,nm(k,i),scope,scale,key,val,r['operation'],where(r)])
 table('经济/投入产出与岗位明细','方式ID|生产方式|方向|对象ID|对象名|数值|资料层|取值角色|缩放|来源',flows)
 table('经济/模组非商品生产修正','方式ID|生产方式|作用域|缩放|修正键|数值|模式|来源',tax)
 prices={v[0]:v[7] for v in goods}
 flowset=defaultdict(list)
 for p,_,dir,item,_,q,lay,role,scale,where_ in flows:
  if role!='已被整项替换':flowset[p,dir,item].append((lay,q))
 for (p,dir,item),vs in sorted(flowset.items()):
  good=dir!='岗位'
  a=sum(q for _,q in vs) if all(isinstance(q,(float,int)) for _,q in vs) else None
  price=prices.get(item) if good else None
  inout.append([p,nm('production_methods',p),dir,item,nm('goods' if good else 'pop_types',item),a,price,a*price if price is not None and a is not None else None,mode('production_methods',p),len(vs)])
 table('经济/方式单级静态候选','方式ID|名称|方向|对象|对象名|净变化量|基价|基价折算|叠加方式|纳入声明数',inout)
 # 居民消费、财富包和资格
 needs=[];wealth=[]
 for i in allids('pop_needs'):
  k='pop_needs';default=vals(k,i,'default')
  edge(k,i,'默认商品','goods',default)
  for v in arr(vals(k,i,'entry','entries')):
   item=v.get('goods')
   edge(k,i,'消费替代','goods',item)
   needs.append([i,nm(k,i),default,item,nm('goods',item),v.get('weight'),v.get('min_supply_share'),v.get('max_supply_share'),mode(k,i),src(k,i)])
 for i in sorted(allids('buy_packages'),key=lambda x:int(x.split('_')[-1])):
  k='buy_packages'
  for need,amount in vals(k,i,'goods').items():
   edge(k,i,'需求预算','pop_needs',need)
   wealth.append([i,i.split('_')[1],need,nm('pop_needs',need),b(k,i).get('goods',{}).get(need),amount,b(k,i).get('political_strength'),mode(k,i)])
 table('人口/消费替代与份额','需求ID|需求|默认商品|可替代商品ID|商品|权重|最低份额|最高份额|需求变更|定位',needs)
 table('人口/财富档需求量','消费包|财富等级|需求ID|需求|原版预算|叠加预算|原版政治力量|消费包变更',wealth)
 quals=[]
 for i,r in bmap('qualifications').items():
  v=r['fields'];s=v['中文解读'];p=b('pop_types',i)
  edge('pop_types',i,'资质规则','qualifications',i)
  quals.append([i,r['name'],v.get('strata'),p.get('start_sol'),p.get('wage_weight'),p.get('working_adult_ratio'),v.get('can_always_hire'),v.get('has_qualifications'),s.get('threshold'),s.get('formula'),s.get('penalties'),s.get('decay'),v.get('favored_types'),v.get('formula')])
 table('人口/职业与资质','职业ID|职业|阶层|初始生活水平|工资权重|劳动人口占比|随时可雇佣|有资质|门槛|增长公式解读|惩罚|衰减|优待来源|条件结构',quals)
 for k in ['pop_types','goods','buildings','technologies','pop_needs','laws','production_method_groups','production_methods']:
  print(k,len(bmap(k)),len(tmap(k)),len(allids(k)))
 for k in ['events','journal_entries','decisions']:
  for i,r in bmap(k).items():
   if i in tmap(k):continue
   for field,to,rel in [('events_out','events','相关事件'),('jes_out','journal_entries','相关日志')]:
    for val in r['fields'].get(field,[]):
     key=val.get('id') if isinstance(val,dict) else val
     if isinstance(key,str) and (key in bmap(to) or key in tmap(to)):edge(k,i,rel,to,key)
 for i,v in resources.items():
  for fld in ('capped','discoverable'):
   for x in v.get(fld,{}) or {}:edge('state_regions',i,'原版'+('已知潜力' if fld=='capped' else '勘探类总潜力'),'buildings',x)
  for x in v.get('traits',{}):edge('state_regions',i,'原版州特质','state_traits',x)
 for i,v in geo['countries'].items():
  edge('country_start',i,'所属国家','country_definitions',i)
  for oid in v.get('laws',{}).values():
   if isinstance(oid,str) and oid in bmap('laws'):edge('country_start',i,'原版开局法律','laws',oid)
  for obj in v.get('subjects',[]):
   if obj.get('country') in bmap('country_definitions'):edge('country_start',i,'原版附属国','country_definitions',obj['country'])
  for obj in v.get('military',{}):
   if obj in bmap('ship_types'):edge('country_start',i,'原版开局舰艇','ship_types',obj)
   if obj in bmap('combat_unit_types'):edge('country_start',i,'原版开局兵种','combat_unit_types',obj)
  for fld,kind in [('cultures','cultures'),('religions','religions'),('institutions','institutions'),('buildings','buildings'),('states','state_regions')]:
   for item in v.get(fld,[]):
    if isinstance(item,dict):item=item.get('id',item.get('state'))
    if isinstance(item,str) and item in bmap(kind):edge('country_start',i,'原版开局'+title(kind),kind,item)
 for i,p in bmap('characters').items():
  f=p['fields']
  for fld,kind in [('culture','cultures'),('religion','religions'),('ideology','ideologies'),('traits','character_traits'),('openingCountries','country_definitions')]:
   for item in arr(f.get(fld)):
    if isinstance(item,str) and item in bmap(kind):edge('characters',i,title(kind),kind,item)
 enrich(out,edge,table)
 print('关系',len(edges),'待查',len(unresolved),Counter(x[2] for x in unresolved))
 edges_sorted=sorted(edges)
 table('关联/全部关系','起点类型|起点ID|起点名|关系|目标类型|目标ID|目标名',([k,i,nm(k,i),r,q,x,nm(q,x)] for k,i,r,q,x in edges_sorted))
 csvout(stack/'引用待核.csv',['起点类型','起点ID','关系','目标类型','未匹配值'],sorted(unresolved))
 publish(edges_sorted)


def enrich(out,edge,table):
 all_tech=set(allids('technologies'));all_law=set(allids('laws'))
 for k in ['patent_sectors','research_focus','research_projects']:
  for i,rec in tmap(k).items():
   d=rec['fields']
   for sub,field,kind in [('公司与专利部门','公司ID','company_types'),('建筑与专利部门','建筑ID','buildings'),('科技与专利部门','科技ID','technologies'),('重心部门倍率','部门ID','patent_sectors'),('研究项目部门权重','部门ID','patent_sectors')]:
    for obj in d.get(sub,[]):edge(k,i,sub,kind,obj[field])
   if k=='research_projects':
    edge(k,i,'项目日志','journal_entries',d['日志ID'])
    edge(k,i,'项目启动','scripted_buttons',d['启动按钮'])
    for tech in d['可见及可启动所涉科技ID'].split('|'):edge(k,i,'可见性或条件','technologies',tech)
 for i,rec in bmap('country_definitions').items():
  f=rec['fields']
  if isinstance(f.get('capital'),str) and f['capital'] in bmap('state_regions'):edge('country_definitions',i,'首都','state_regions',f['capital'])
  for x in arr(f.get('cultures')):
   if isinstance(x,str) and x in bmap('cultures'):edge('country_definitions',i,'主体文化','cultures',x)
 for k in ['combat_unit_types','ship_types','mobilization_options']:
  for i,rec in bmap(k).items():
   for v in ['costs','construction','upkeep']:
    for d in arr(rec['fields'].get(v)):
     if isinstance(d,dict) and d.get('good') in bmap('goods'):edge(k,i,'原版军事物资','goods',d['good'])
 def rows(name):
  with (out/'资源变化'/(name+'.csv')).open(encoding='utf-8-sig',newline='') as fp:yield from csv.DictReader(fp)
 raw=defaultdict(lambda:[0,0,0,0,[]])
 for state,v in resources.items():
  for n,f in enumerate(('capped','discoverable')):
   for key,q in v[f].items():raw[state,key][n]=q
 for row in rows('州矿藏增量'):
  state,key=row['州ID'],row['建筑ID'];t=row['直接触发'];n=int(row['新增潜力'])
  d=raw[state,key];d[2 if t=='开局' else 3]+=n;d[4].append(row['阶段ID'])
  edge('state_regions',state,'开局增量' if t=='开局' else '阶段增量','buildings',key)
  if t!='开局':edge('state_regions',state,'矿藏科技条件','technologies',t)
 for row in rows('州水资源'):
  state,key=row['州ID'],row['建筑ID'];d=raw[state,key];d[2]+=int(row['新增潜力']);d[4].append(row['效果ID'])
  edge('state_regions',state,'开局水厂','buildings',key)
 for row in rows('开局与阶段州特质'):
  edge('state_regions',row['州ID'],'脚本赋予特质','state_traits',row['州特质ID'])
 table('关联/逐州资源基数与增量','州ID|州名|建筑ID|建筑|原版定额|原版勘探类总潜力|T&R开局增加|T&R后续阶段新增|原版加模组开局|全部阶段后候选总量|变更效果或阶段',([state,nm('state_regions',state),key,nm('buildings',key),a,b0,c,d,a+b0+c,a+b0+c+d,';'.join(stages)] for (state,key),(a,b0,c,d,stages) in sorted(raw.items())))
 def walk(v):
  if isinstance(v,dict):
   for key,item in v.items():
    if key=='$order':continue
    yield key,item
    yield from walk(item)
  elif isinstance(v,list):
   for item in v:yield from walk(item)
 tr=[]
 for r in records:
  if r['layer']!=T:continue
  k=r['kind'];i=r['id']
  for key,v in walk(r['fields']):
   op=key.split(' ')[0]
   for ty in ('scripted_effects','scripted_triggers','script_values'):
    if op in tmap(ty) and not (k==ty and i==op):edge(k,i,'引用'+title(ty),ty,op)
   if isinstance(v,str) and v in tmap('script_values'):edge(k,i,'读取脚本值','script_values',v)
   if op=='trigger_event':
    event=v.get('id') if isinstance(v,dict) else v
    if isinstance(event,str) and (event in bmap('events') or event in tmap('events')):edge(k,i,'触发事件','events',event)
   if op in ('has_technology_researched','add_technology_researched','is_researching_technology','can_research') and isinstance(v,str) and v in all_tech:edge(k,i,op,'technologies',v)
   if op in ('has_law','activate_law') and isinstance(v,str) and v.split(':')[-1] in all_law:edge(k,i,op,'laws',v.split(':')[-1])
   if op in ('add_technology_progress','has_technology_progress') and isinstance(v,dict) and v.get('technology') in all_tech:edge(k,i,op,'technologies',v['technology'])
   if op in ('add_modifier','remove_modifier'):
    target=v.get('name') if isinstance(v,dict) else v
    if isinstance(target,str) and target in tmap('static_modifiers'):edge(k,i,op,'static_modifiers',target)
   if op=='create_building' and isinstance(v,dict) and k=='history_buildings':
    tr.append([r['path'],v.get('building'),nm('buildings',v.get('building')),v.get('level'),v.get('reserves'),v.get('activate_production_methods'),j(v)])
 table('经济/模组开局建造语句','文件|建筑ID|名称|等级|储备|方式|完整参数（须按原作用域筛选）',tr)
 for i,r in bmap('trade').items():
  for param in r['fields']['参数']:edge('trade',i,'经济参数','defines','NEconomy.'+param)
 for i,r in bmap('state_regions').items():
  for trait in arr(r['fields']['底图定义'].get('traits')):
   for t in arr(trait):edge('state_regions',i,'原版州特质','state_traits',t)
  for x in arr(r['fields']['底图定义'].get('arable_resources')):edge('state_regions',i,'耕地可选','buildings',x)
 for i,r in bmap('cultures').items():
  d=r['fields']['开局统计']
  for x in arr(d.get('obsessions')):edge('cultures',i,'痴迷品','goods',x)
  edge('cultures',i,'宗教','religions',d.get('religion'))
 for i,r in bmap('amendments').items():
  for x in arr(r['fields'].get('allowedLaws')):edge('amendments',i,'原版适用法','laws',x)
  edge('amendments',i,'原版母法','laws',r['fields'].get('parent'))
 for i in allids('prestige_goods'):
  good=vals('prestige_goods',i,'goods','base_good_id')
  if isinstance(good,str) and good in allids('goods'):edge('prestige_goods',i,'基品','goods',good)

def summary(r):
 f=r['fields'];k=r['kind']
 preferred='era category cost technology_cost unlocking_technologies group group_id building_group required_construction production_method_groups production_methods default weight wage_weight start_sol strata 中文解读 wealth goods input output jobs building_modifiers technologies progressiveness institution parent modifier base_good_id building_types region arable population value scope type class file 说明'.split()
 def brief(o):
  if isinstance(o,dict):return '、'.join(str(key)+' '+(text(v) if not isinstance(v,(dict,list)) else '…') for key,v in list(o.items())[:5])
  if isinstance(o,list):return '、'.join(text(v)[:30] for v in o[:5])
  return text(o)
 labels=dict(era='时代',category='类别',cost='基价' if k=='goods' else '成本',technology_cost='研究费',unlocking_technologies='前置',building_group='建筑组',required_construction='建设',production_method_groups='方式组',production_methods='生产方式',default='默认',weight='权重',wage_weight='相对工资',start_sol='生活水平',wealth='财富',goods='消费',input='投入',output='产出',jobs='岗位',progressiveness='进步性',institution='机构',parent='上级',group='分组',group_id='组键',building_types='建筑',value='取值',type='类型',population='人口',region='区域')
 fields=[(a,f[a]) for a in preferred if a in f and f[a] not in (None,'',{},[])]
 if not fields:fields=[(a,v) for a,v in f.items() if v not in ('',None) and a not in ('en','name','zh','id','icon','texture','text','$order','description')]
 return ' · '.join((labels.get(a,a)+' '+brief(v)[:65]) for a,v in fields[:3])[:150]
def md(v):
 return text(v).replace('\n',' ').replace('\r',' ').replace('|','&#124;').replace('<','&lt;').replace('>','&gt;').replace(chr(96),'ˋ')
LAYERS={'原版':'03-原版','Tech & Res':'04-Tech-Res','旧版参照':'08-旧版隔离','脚本字典':'09-接口字典'}

def publish(es):
 grouped=defaultdict(list)
 for r in records:grouped[r['layer'],r['kind']].append(r)
 coverage=[];index=[]
 for layer,folder in LAYERS.items():
  sub=root/folder;toc=[f'# {layer} · 分类索引','', '[返回资料总览](../README.md) · [打开离线检索](../00-设定检索.html)','']
  if layer==E:toc+=['本目录仅作 1.13.11 历史参照。没有把这里的数值补进 1.15 的商品、科技或平衡计算。','']
  if layer==U:toc+=['这里列出 1.15.3 引擎报告中可查到的脚本能力及作用域。接口数不能当成科技、法律或模组条目数。','']
  last=None
  for k,(family,title0) in CATS.items():
   rows=grouped[layer,k]
   if not rows:continue
   if last!=family:toc+=['','## '+family,'','| 数据表 | 声明数 | 独立键 | 逐项字段 |','|---|---:|---:|---|'];last=family
   index.append([layer,family,title(k),k,len(rows),len(db[layer,k]),sum(1 for v in rows if v['operation']=='仅索引')])
   loc=family+'/'+title0
   toc.append(f'| [{title(k)}]({loc}.md) | {len(rows):,} | {len(db[layer,k]):,} | [JSONL]({loc}.jsonl) |')
   path=sub/family/title0
   write(path.with_suffix('.jsonl'),''.join(j(r)+'\n' for r in rows))
   head=[f'# {layer} · {title(k)}','',f'[上级目录](../README.md) · [全部字段]({title0}.jsonl) · [检索与对照](../../00-设定检索.html)','',f'共 {len(rows):,} 条，按 {len(db[layer,k]):,} 个独立键计。类型为 \x60{k}\x60。摘要只列部分字段，完整收录范围见同名 JSONL 和[来源说明](../../01-资料与边界/来源与字段.md)。','',
   '| 行 | 名称 | 键 | 方式 | 设置摘要 | 定位 |','|--:|---|---|---|---|---|']
   for line,r in enumerate(rows,1):
    name='—' if r['name']==r['id'] else md(r['name'])
    head.append(f"|{line}|{name}|\x60{md(r['id'])}\x60|{r['operation']}|{md(summary(r))}|{md(where(r))}|")
   write(path.with_suffix('.md'),'\n'.join(head)+'\n')
  write(sub/'README.md','\n'.join(toc)+'\n')
 csvout(root/'01-资料与边界/分类计数.csv',['资料层','系统','类别','类型键','声明数','独立键','其中仅索引'],index)
 for k,(family,sub) in CATS.items():
  if family.startswith('14-'):continue
  aa=set(bmap(k));bb=set(tmap(k))
  if not aa and not bb:continue
  coverage.append([family,title(k),k,len(grouped[B,k]),len(aa),sum(v['operation']=='仅索引' for v in grouped[B,k]),len(grouped[T,k]),len(bb),len(aa&bb),len(bb-aa),len(aa|bb)])
 csvout(root/'05-叠加核对/两层覆盖.csv',['系统','类别','类型','原版行','原版键','原版含仅标题项','模组行','模组键','同键','仅模组表见','键并集（非运行时计数）'],coverage)
 out=root/'07-结构化数据';sql=out/'设定库.sqlite3'
 dest=out/'设定库.tmp'
 with sqlite3.connect(dest) as conn:
  conn.executescript("""DROP TABLE IF EXISTS entry;DROP TABLE IF EXISTS relation;DROP TABLE IF EXISTS category;
  CREATE TABLE entry(rowid INTEGER PRIMARY KEY,layer,kind,id,name,en,source,version,path,line,operation,fields);
  CREATE INDEX lookup ON entry(kind,id,layer);
  CREATE INDEX title ON entry(name);
  CREATE TABLE relation(kind,id,relation,target_kind,target_id,PRIMARY KEY(kind,id,relation,target_kind,target_id));
  CREATE INDEX reverse ON relation(target_kind,target_id);
  CREATE TABLE category(kind TEXT PRIMARY KEY,domain,type_name);""")
  conn.executemany('INSERT INTO entry VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',([n]+[r.get(s,'') for s in 'layer kind id name en source version path line operation'.split()]+[j(r['fields'])] for n,r in enumerate(records,1)))
  conn.executemany('INSERT INTO relation VALUES(?,?,?,?,?)',es)
  conn.executemany('INSERT INTO category VALUES(?,?,?)',[(k,v[0],v[1]) for k,v in CATS.items()])
  assert conn.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
 conn.close();dest.replace(sql)
 payload=base64.b64encode(gzip.compress(j(dict(records=records,types=CATS,edges=es)).encode(),compresslevel=5,mtime=0)).decode()
 if (HERE/'browser.html').exists():
  template=(HERE/'browser.html').read_text(encoding='utf-8-sig')
  assert template.count('__PAYLOAD__')==1
  write(root/'00-设定检索.html',template.replace('__PAYLOAD__',payload))
 else:print('待浏览页模板')
 print('层',Counter(r['layer'] for r in records),'压缩载荷',len(payload),'关系',len(es))
