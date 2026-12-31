"""Build a local, browser-only planning view; only include human-facing fields."""
from pathlib import Path
import json, sqlite3, gzip, csv, base64,re
from collections import defaultdict
from throughput import extract as extract_throughput
from country_buffs import country_buffs
from fiscal import prepare_fiscal
from infra import prepare_infra
from packages import package_view
src=Path(__file__).resolve().parent
d=src.parent.parent
def load(n):
 return json.loads((src/(n+'.json')).read_text('utf-8-sig'))
def rows(name):
 with (d/'06-专项表'/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:yield from csv.DictReader(f)
conn=sqlite3.connect((d/'07-结构化数据/设定库.sqlite3').as_uri()+'?mode=ro',uri=True)
cn=lambda v:bool(re.search(r'[\u3400-\u9fff]',v))
cats={'production':'生产','military':'军事','society':'社会','industrial':'工业品','staple':'必需品','luxury':'奢侈品'}
groups={'bg_water_farms':'水源地','bg_nuclear_weapons':'核工业','bg_opera':'剧院','bg_hydroponic_farms':'水培农场','bg_uranium_mining':'铀矿','bg_monuments_hidden':'特殊奇观','lawgroup_advanced_education':'高等教育政策','lawgroup_bioethics':'生命伦理','lawgroup_data_policy':'数据政策','lawgroup_environmental_policy':'环境政策','lawgroup_lgbtq_rights':'性少数群体权利','lawgroup_mining_policy':'采矿政策','lawgroup_national_electric_system':'电力体系','lawgroup_uranium_usage':'核能使用','institution_environmental_policy':'环境治理','institution_higher_education':'高等教育','british_indian_caste_system':'英属印度种姓制度','ztr_decolonization_content':'非殖民化','ztr_historical_content':'历史事件','ztr_pop_lag_fix':'人口性能调整','ztr_atom_bomb_content':'原子能事件','ztr_climate_disasters':'气候灾害','ztr_patent_research_bonus':'专利科研加成'}
hidden={'customizable_localization','modifier_type_definitions','trade','name_pools','qualification_mods','history_research','political_movement_pop_support','political_lobby_appeasement','dynamic_country_names','ship_name_definitions'}
numbers={'cost':'基础花费','wage_weight':'工资权重','dependent_wage':'受扶养者收入','working_adult_ratio':'劳动人口占比','consumption_mult':'消费倍率','political_engagement_base':'基础政治参与','political_engagement_literacy_factor':'识字率参与系数','sol_change_impact':'生活水平变化影响','start_sol':'初始生活水平','education_access':'受教育机会','literacy_target':'识字率目标','wealth':'财富等级','political_strength':'政治力量','progressiveness':'进步性','prestige_factor':'威望系数','convoy_mult':'运输船需求倍率','convoy_cost_multiplier':'运输船需求倍率','traded_quantity':'贸易批量','consumption_tax_cost':'消费税成本','obsession_chance':'痴迷倾向','threshold':'门槛','maxManpower':'最大人力','supplyCapacity':'补给容量','max_manpower':'最大人力','supply_capacity':'补给容量','population':'开局人口','arable':'耕地','stateCount':'分布州数','level':'等级','required_construction':'建造需求','construction':'建造需求','technology_cost':'基础研究成本','min_support':'最低支持率','start_quality_of_life':'初始生活水平','max_level':'等级上限','value':'数值','relations_improvement_max':'改善关系上限','relations_progress_per_day':'每日关系变化','weight':'权重','base_weight':'基础倾向','intensity':'强度','total':'总量'}
def safe(v):
 return isinstance(v,str) and not re.search(r'[\[\]#$@={}<>_\\]|(?:\w+:\w+)|(?:[a-z][A-Z][a-z]+[A-Z])',v) and len(v)<140
types={k:[domain,label[3:]] for k,domain,label in conn.execute('select * from category order by domain,type_name') if int(domain[:2])<12 and k not in hidden and not k.startswith('history_')}
objects={};simple={};branches={'production':'生产','military':'军事','society':'社会'}
# Upper groups absent in the base snapshot. Community parent lookup:
# Schimotzki/Vic3database 8281a037, site/app/economy-calc.js, parent group table.
# Keep only links whose two endpoints exist in this workbench. Direct mod declarations win.
parents={'bg_staple_crops':'bg_agriculture','bg_subsistence_agriculture':'bg_agriculture',
         'bg_subsistence_ranching':'bg_ranching','bg_cossack_host':'bg_ranching',
         'bg_ship_construction':'bg_light_industry','bg_construction':'bg_public_infrastructure',
         'bg_army_logistics_center':'bg_army','bg_conscription':'bg_army',
         'bg_trade':'bg_private_infrastructure'}
for layer,k,key,name,en,op,f in conn.execute("select layer,kind,id,name,en,operation,fields from entry where layer in ('原版','Tech & Res') order by rowid"):
 data=json.loads(f)
 if k=='script_values' and isinstance(data.get('value'),(int,float)) and len(data)==1:simple[key]=data['value']
 if k not in types:continue
 uid=k+':'+key
 name=groups.get(key,name)
 if not safe(name) or name in ('-','—','') or name==key and not cn(name):
  name=en if safe(en) and en and en!=key else (types[k][1]+'（未命名）')
 rec=objects.setdefault(uid,{'n':name,'v':{}})
 if k=='building_groups' and data.get('parent_group'):parents[key]=data['parent_group']
 v=rec['v']
 if k=='technologies':
  if layer=='原版':
   rec['orig']={'era':int(data['era'].split('_')[-1]),'branch':data['category'],'parents':['technologies:'+x for x in data['unlocking_technologies']]}
  if (a:=data.get('ai_weight')) and isinstance(a,dict) and isinstance(a.get('value'),(int,float)):rec['weight']=a['value']
  continue
 if k=='eras' and layer=='原版':rec['origCost']=data['technology_cost']
 if k=='qualifications':
  v['所属阶层']={'upper':'上层','middle':'中层','lower':'下层'}.get(data.get('strata'),'未指定')
  for field,label in [('threshold','转职门槛'),('formula','增长公式'),('penalties','额外限制'),('decay','衰减规则')]:
   s=data.get('中文解读',{}).get(field)
   if s and not re.search(r'[_#$\[\]]',s):v[label]=s
 if k=='state_regions':v['可耕地']=data.get('底图定义',{}).get('arable_land',0)
 if k=='cultures':data=data.get('开局统计',data)
 if k=='pop_types' and safe(data.get('qualifications_desc')):rec['desc']=data['qualifications_desc']
 for a in [data.get('台账_1.15.3',{}),data]:
  for field,label in numbers.items():
   if k=='goods' and field=='cost':continue
   val=a.get(field)
   if isinstance(val,str) and re.fullmatch(r'-?\d+(\.\d+)?',val):val=float(val)
   if isinstance(val,(int,float)) and not isinstance(val,bool):v[label]=val
   if field in ('construction','required_construction') and isinstance(val,str):rec['buildCost']=val
  for f1 in ('attributes','effects'):
   if not isinstance(a.get(f1),list):continue
   for attr in a[f1]:
    if isinstance(attr,dict) and safe(attr.get('name')) and cn(attr['name']) and isinstance(attr.get('value'),(int,float)):
     v[attr['name']+('（%）' if attr.get('percent') else '')]=round(attr['value']*(100 if attr.get('percent') else 1),6)
  for tag,label in [('qualifications_desc','入职条件'),('progressiveness','进步性'),('stats','战斗属性'),('modifier','效果'),('conditions','条件')]:
   val=a.get(tag)
   if k!='technologies' and safe(val) and cn(val):v[label]=val
  if not en and safe(a.get('en')):en=a['en']
 if safe(en) and en:rec['en']=en
for sub,parent in parents.items():
 a,b='building_groups:'+sub,'building_groups:'+parent
 if a in objects and b in objects:objects[a]['parentGroup']=b
for i,r in objects.items():
 if (c:=r.pop('buildCost',None)) and c in simple:r['v']['建造需求']=simple[c]
origUse=defaultdict(list)
for k,i,f in conn.execute("select kind,id,fields from entry where layer='原版' and kind!='technologies'"):
 obj=k+':'+i
 if obj in objects:
  for a in json.loads(f).get('unlocking_technologies',[]) or []:
   if isinstance(a,str):origUse[a].append(['需科技',obj])
edges=[(a+':'+i,rel,b+':'+j) for a,i,rel,b,j in conn.execute('select * from relation') if a+':'+i in objects and b+':'+j in objects]
throughput=extract_throughput(conn)
for uid,modifier in throughput.items():
 if modifier['tpTarget']:assert modifier['tpTarget'] in objects
 objects[uid].update(modifier)
buffs=country_buffs(conn,objects)
fiscal=prepare_fiscal(conn,objects)
infra=prepare_infra(conn,objects)
intro=load('tech_text');pos=load('positions');eff=load('tech_effects');van=load('vanilla_effects');actions=load('tech_actions')
for r in rows('研究/科技与前置'):
 key=r['科技ID'];x=objects['technologies:'+key]
 text=intro.get(key,{})
 x.update(era=int(r['T&R时代'][4:]),branch=r['原生类别'],parents=['technologies:'+i for i in r['前置ID'].split('; ') if i],ref=pos.get(key),desc=text.get('text',''),note=text.get('kind',''),fx=eff[key],action=actions.get(key,''))
 if text.get('original'):
  prose=text['original'].replace('\\n','\n').replace('#!','').replace('#i ','').replace('#v ','')
  for good,word in [('meat','meat'),('good_uranium','uranium'),('rare_earths','rare earths'),('sugar','sugar')]:
   prose=prose.replace("[GetGoods('"+good+"').GetName]",word)
  assert not re.search(r'[_#\[\]$]',prose)
  x['englishIntro']=prose
 if 'orig' in x:
  x['orig']['fx']=van[key]
  x['orig']['action']=''
  x['vanillaUses']=origUse[key]
for r in rows('经济/商品价格对照'):
 rec=objects['goods:'+r['ID']]
 if r['候选基价']:rec['p']=float(r['候选基价'])
 rec['cat']=cats.get(r['模组类别'] or r['原类别'],'其他')
for r in rows('经济/方式单级静态候选'):
 key='production_methods:'+r['方式ID'];obj=('pop_types:' if r['方向']=='岗位' else 'goods:')+r['对象']
 assert obj in objects
 objects[key].setdefault('f',[]).append([r['方向'],obj,float(r['净变化量']) if r['净变化量'] else None])
for r in rows('经济/模组非商品生产修正'):
 m=re.fullmatch(r'goods_(input|output)_(.+)_mult',r['修正键'])
 if m and r['作用域']=='building_modifiers' and r['缩放']=='unscaled':
  good='goods:'+m[2]
  assert good in objects
  objects['production_methods:'+r['方式ID']].setdefault('flowRates',[]).append(
    ['投入' if m[1]=='input' else '产出',good,round(float(r['数值'])*100,8)])
children=defaultdict(list)
def link(k,i,t,j):
 a=k+':'+i;b=t+':'+j
 if b not in children[a]:children[a].append(b)
for r in rows('经济/建筑与建造条件'):
 link('building_groups',r['建筑组ID'],'buildings',r['建筑ID'])
for r in rows('经济/建筑到生产方式'):
 link('buildings',r['建筑ID'],'production_method_groups',r['方式组ID'])
 link('production_method_groups',r['方式组ID'],'production_methods',r['生产方式ID'])
for a,z,b in edges:
 if z in ('候选方式','包含方式组') and b not in children[a]:children[a].append(b)
assert len(throughput)==63, '核对原版与模组生产方式的吞吐量修正'
mine='buildings:building_iron_mine'
optim='production_method_groups:pmg_data_optimization_light_industry'
assert optim in children[mine]
assert [objects[x].get('tp',0) for x in children[optim]]==[0,7.5,20,45,85,150]
for row in rows('人口/消费替代与份额'):
 objects['pop_needs:'+row['需求ID']].setdefault('needs',[]).append(['goods:'+row['可替代商品ID'],*[float(row[z]) if row[z] else None for z in ('权重','最低份额','最高份额')]])
for row in rows('人口/财富档需求量'):
 objects['buy_packages:'+row['消费包']].setdefault('budget',[]).append(['pop_needs:'+row['需求ID'],float(row['叠加预算'])])
for row in rows('关联/逐州资源基数与增量'):
 objects['state_regions:'+row['州ID']].setdefault('land',[]).append(['buildings:'+row['建筑ID'],int(row['原版加模组开局']),int(row['T&R后续阶段新增'])])
for u,r in objects.items():
 if u.startswith('technologies:'):assert (u.split(':',1)[1] in pos)==('orig' in r)
assert len(intro)==len(eff)==449 and len(pos)==len(van)==179
assert all(info.get('text','').strip() for info in intro.values())
assert sum(len(obj.get('parents',[])) for k,obj in objects.items() if k.startswith('technologies:'))==632
packages=package_view(conn,objects,src)
conn.close()
data=json.dumps([types,objects,edges,children,buffs,fiscal,infra,packages],ensure_ascii=False,separators=(',',':')).encode()
pack=base64.b64encode(gzip.compress(data,5,mtime=0)).decode()
html=(src/'page.html').read_text('utf-8-sig')
js=';\n'.join((src/file).read_text('utf-8-sig') for file in ['icons.js','layout.js','technology.js','production.js','panel.js','population.js','market.js','fiscal.js','infra.js','economy.js','scenario.js','research.js','reports.js','lab.js','method-picker.js','app.js'])
css='\n'.join((src/file).read_text('utf-8-sig') for file in ['style.css','lab.css','research.css','method-picker.css','reports.css'])
html=html.replace('@@STYLE@@',css).replace('@@SCRIPT@@',js).replace('@@DATA@@',pack)
assert '@@' not in html
(src.parent/'工作台原型.html').write_text(html,encoding='utf8')
print(len(objects),len(edges),len(intro),'descriptions,',len(eff),'technology records')
