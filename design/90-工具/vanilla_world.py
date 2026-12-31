"""原版地理、人口、国别与人物事实交叉表。读取公开数据快照，不联网、不执行 JS。Python 3.10+。"""
from collections import defaultdict,Counter
from pathlib import Path
import csv, json, hashlib, re, argparse
import clause
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('cache',type=Path,help='源清单中的仓库父目录')
ap.add_argument('out',type=Path,help='专项表输出目录')
args=ap.parse_args()
cache,out=args.cache,args.out
out.mkdir(exist_ok=True,parents=True)
geo=cache/'Vic3MapCSharp/_Input'
snap=cache/'victoria3-encyclopedia'
vic=cache/'Vic3database/site'
read=lambda p:p.read_text('utf-8-sig')
def load(file):
    # 只解析 JSON 数据结构
    return json.loads(read(file).split('=',1)[1].strip().rstrip(';'))
def seq(x):return [] if x is None else x if isinstance(x,list) else [x]
def unpack(x):return str(x).split(' ',1)[0].split(':')[-1]
def norm(x):return ('x'+x[1:].upper()) if isinstance(x,str) and x[:1] in ['X','x'] else x
def pname(a):return {norm(x) for x in a}
def text(x):
    if isinstance(x,bool):return '是' if x else '否'
    if isinstance(x,dict) or isinstance(x,list) and any(isinstance(z,(list,dict)) for z in x):
        return json.dumps(x,ensure_ascii=False,separators=(',',':'))
    if isinstance(x,list):return '|'.join(map(str,x))
    if isinstance(x,float) and x.is_integer():return int(x)
    if isinstance(x,str) and x.startswith(('=','+','@')):return "'"+x
    return x
book={}
def table(label,title,cols,source,notes):
    sect,name=label.split('/')
    book[label]=[title,cols.split(),source,notes,[]]
    def add(*vals):
        if len(vals)!=len(book[label][1]):raise ValueError((label,len(vals),len(book[label][1])))
        book[label][-1].append([text(v) for v in vals])
    return add
audit=table('00-核查/01-源码指纹','地图工具输入与 1.15.1 交叉验证','原数据路径 字节数 缓存SHA256 百科1.15.1记录SHA256 比较 M仓库相对路径','M、A','只比较输入文件。哈希不一致本身无法判定是版本差还是第三方改写。')
issue=table('00-核查/02-差异与缺项','版本差异和缺项','对象 对象ID 指标 新口径 对照口径 解释','M、A、S','按事实并列，保留来源差异。')
h=json.loads(read(snap/'history/20261115-155517-601648-211f7b0b/source-hashes.json'))
files=sorted(list(geo.rglob('*.txt'))+[geo/'map_data/default.map'])
identical=0
for file in files:
    rel=file.relative_to(geo).as_posix();k='game/'+rel
    p=hashlib.sha256(file.read_bytes()).hexdigest()
    identical+=int(p==h.get(k))
    audit(k,file.stat().st_size,p,h.get(k),'相同' if p==h.get(k) else '不同' if k in h else '无对照',file.relative_to(cache/'Vic3MapCSharp').as_posix())
def ast(f):
    a,e=clause.parse(read(f))
    if e:raise ValueError((f,e[:5]))
    return a
def defs(path):
    d={}; loc={}
    for f in sorted((geo/path).glob('*.txt')):
        for key,op,v,line in ast(f):
            if key in d:raise ValueError(('重复内码',path,key))
            val=clause.compact(v)
            d[key]=val;loc[key]=f.relative_to(geo).as_posix()+':'+str(line)
    return d,loc
regions,sloc=defs('map_data/state_regions')
for k,v in regions.items():
    if 'traits' in v:v['traits']=[a for item in v['traits'] for a in seq(item)]
areas,aloc=defs('common/geographic_regions')
sr,rloc=defs('common/strategic_regions')
countries,kloc=defs('common/country_definitions')
cultures,cloc=defs('common/cultures')
hist={unpack(k):v for k,v in clause.compact(ast(geo/'common/history/states/00_states.txt'))['STATES'].items()}
terrain={norm(k):v for k,_,v,l in ast(geo/'map_data/province_terrains.txt')}
atlas=clause.compact(ast(geo/'map_data/default.map'))
lakes,seas=pname(atlas['lakes']),pname(atlas['sea_starts'])
pop,cc,pol,char,econ=[load(snap/n) for n in ('map-data.js','cultures-data.js','geopolitics-data.js','characters-data.js','data.js')]
pstate={s['id']:s for s in pop['states']}
if isinstance(econ['buildings'],list):econ['buildings']={v['id']:v for v in econ['buildings']}
routes=json.loads(read(vic/'seo-meta/meta-vic3.json'))['routes']
vstate=load(vic/'explorable-real-world-resources/data-regions-vanilla.js')
def name(src,k,lang=0):
    s=routes.get(src+'/'+(k or ''),{}).get('t',['',''])[lang]
    return re.sub(r' \([M-Z0-9]{3}\)$','',s.split(' · ')[0])
def cn(k):return char['countries'].get(k) or name('country',k) or k
def sn(k):return name('state-region',k) or pstate.get(k,{}).get('name') or k
def bn(k):return econ['buildings'].get(k,{}).get('name') or name('building',k) or k
def rn(k):return cc['religions'].get(k,{}).get('name') or k
def cun(k):return cc['cultures'].get(k,{}).get('name') or k
def trn(k):return cc['traits'].get(k,{}).get('name') or k
def nm(a,k):return a.get(k,{}).get('name') or k
# 州定义和资源
state=table('01-空间与资源/01-州与海域','州与海域主表','州ID 中文 英文 地图编号 分类 战略区ID 战略区名 省份数 优质地块数 不可通行省份数 城市 港口 乡村 矿业 林业 中心 海军出口编号 海军出口州 最低寒冷度 最高寒冷度 封锁位置 微景半径倍率 微景中心偏移 耕地 自给建筑 可种建筑 州特质 省份归属国 1.15.1人口 定义','M、A、S','州为 state_region。人口是 A 的 1836 整州历史人口，海域留空。优质地块指 prime_land。')
prov=table('01-空间与资源/02-省份','省份颜色、地形及开局归属','省份色ID 地形 地理类型 州ID 州名 开局国ID 国家 明示州类型 优质地块 不可通行 位置标志 是否海域起点','M','按 xRRGGBB 连接地图、省份地形与开局州。湖泊若不归州保留空白。')
strategy=table('01-空间与资源/03-战略区域','战略区域','战略区ID 中文 英文 中心省 地图色 图形文化 州数 州ID 定义','M、S','地理区域、战略区域、州和省份是不同层级。')
aof=table('01-空间与资源/04-地理区域','地理区域','地理区ID 中文 英文 短键 明列战略区 明列州 展开后州数 定义','M、S','同一个州可以属于多个地理区域。未翻译项以短键查找。')
aexpand=table('01-空间与资源/05-地理区域到州','地理区域与州','地理区ID 地理区名 州ID 州名 纳入方式','M、S','按明列州和战略区域并集展开到州，去重。')
rs=table('01-空间与资源/06-州资源明细','州资源容量与可发现资源','州ID 州名 资源建筑ID 建筑名 定额上限 开局已发现 待发现 枯竭后建筑 定义','M','定额与资源块分别保留，单位为可建等级。开局在产等级另查国别建筑。')
rm=table('01-空间与资源/07-州耕地作物','州与可种建筑','州ID 州名 建筑ID 建筑名 州共享耕地','M','同一州所有农业建筑共享耕地。逐行相加会重复计算。')
trait=table('01-空间与资源/08-州特质','州特质名录','特质ID 名称 开启科技 禁用科技 挂载州数 定义','A、M','启停条件使用百科抽取。挂载州数按 M 统计。')
tm=table('01-空间与资源/09-州特质修正','州特质效果','特质ID 特质名 修正ID 修正名称 数值 百分比标记','A','百分比原始小数，0.1 表示 10%。')
st=table('01-空间与资源/10-州与特质','州特质归属','州ID 州名 特质ID 特质名','M、A','只表示绑定，不保证该特质在任意时间生效。')
totres=table('01-空间与资源/11-世界资源汇总','按建筑汇总资源','资源建筑ID 建筑名 州数 定额合计 已发现合计 待发现合计 定额和发现量合计','M','不含动态事件、模组及枯竭后转换量。')
region_members=defaultdict(list)
for key,v in sr.items():
    for s in v['states']:region_members[s].append(key)
    strategy(key,name('strategic-region',key),name('strategic-region',key,1),v.get('capital_province'),v.get('map_color'),v.get('graphical_culture'),len(v['states']),v['states'],rloc[key])
for key,v in areas.items():
    srs=[unpack(x) for x in v.get('strategic_regions',[])]
    members=defaultdict(set)
    for x in srs:
        for s in sr[x]['states']:members[s].add(x)
    for s in v.get('state_regions',[]):members[s].add('显式')
    n=name('geographic-region',key)
    aof(key,n,name('geographic-region',key,1),v.get('short_key'),srs,v.get('state_regions'),len(members),aloc[key])
    for s,reasons in sorted(members.items()):aexpand(key,n,s,sn(s),sorted(reasons))
traits=Counter(k for v in regions.values() for k in v.get('traits',[]))
for k,v in pop['traits'].items():
    trait(k,v['name'],v['requiredTechnologies'],v['disablingTechnologies'],traits[k],v['source'])
    for a in v['effects']:tm(k,v['name'],a['id'],a['name'],a['value'],a.get('percent'))
# 分州开局。人口、州份、建筑来自独立表，不对未分解字段作推定。
owns=table('02-国别开局/01-领土','各国开局州份','州ID 州名 国家ID 国家 省份数 州总省份数 省份占比 明示州类型 是否分割州','M','同一州可分属多个国家。该比例只表示省数占比。')
claim=table('02-国别开局/02-宣称与故土','州的领土宣称与文化故土','州ID 州名 类别 对象ID 名称','M、A','故土与实际人口、控制权独立。')
vars_=table('02-国别开局/03-州初始变量','开局州变量','州ID 州名 变量 值','M','州级历史脚本显式变量。')
allprovs,owners,totals=defaultdict(list),defaultdict(list),defaultdict(Counter)
refs={v['id']:k for k,v in regions.items()}
for s,v in sorted(regions.items(),key=lambda q:q[1]['id']):
    nm1=sn(s);sid=(s,nm1)
    hav=hist.get(s,{})
    parts=seq(hav.get('create_state'))
    for q in parts:
        owner=unpack(q['country']);sub=q.get('state_type');ps=pname(q.get('owned_provinces',[]))
        owns(*sid,owner,cn(owner),len(ps),len(v['provinces']),round(len(ps)/len(v['provinces']),8),sub,len(parts)>1)
        for a in sorted(ps):
            owners[a].append((s,owner,sub))
    for a in seq(hav.get('set_variable')):vars_(*sid,a['name'],a['value'])
    for a in seq(hav.get('add_claim')):claim(*sid,'领土宣称',unpack(a),cn(unpack(a)))
    for a in seq(hav.get('add_homeland')):claim(*sid,'文化故土',unpack(a),cun(unpack(a)))
    for a in v['provinces']:allprovs[norm(a)].append(s)
    farms=v.get('arable_resources',[])
    for b in farms:rm(*sid,b,bn(b),v.get('arable_land'))
    for k in v.get('traits',[]):st(*sid,k,nm(pop['traits'],k))
    rc=v.get('capped_resources',{});adds=seq(v.get('resource'));pc=Counter(rc)
    ph=Counter();discoverable=Counter()
    for k,num in rc.items():
        rs(*sid,k,bn(k),num,None,None,None,sloc[s]);totals[k]['cap']+=num;totals[k][s]=1
    for a in adds:
        k=a['type'];d=a.get('discovered_amount',0);u=a.get('undiscovered_amount',0)
        rs(*sid,k,bn(k),None,d,u,a.get('depleted_type'),sloc[s]);totals[k]['start']+=d;totals[k]['future']+=u;totals[k][s]=1
        pc[k]+=d;ph[k]+=u;discoverable[k]+=d+u
    for field,a,b in [('定额',Counter(rc),Counter(vstate[s]['capped'])),('发现量合计',discoverable,Counter(vstate[s]['discoverable'])),('州特质',sorted(v.get('traits',[])),sorted(vstate[s]['traits']))]:
        if a!=b:issue('州',s,field,a,b,'M 地图工具和 S 的原版 1.15.3 数据口径差异')
    old=pstate.get(s,{})
    if old:
        for field,a,b in [('可利用',pc,Counter(old['resources'])),('待发现',ph,Counter(old['hidden'])),('省数',len(v['provinces']),old['provinceCount']),('耕地',v.get('arable_land'),old['arable']),('可种建筑',sorted(farms),sorted(old['farms']))]:
            if a!=b:issue('州',s,field,a,b,'M 和 A 的 1.15.1 开局口径差异')
    if len(region_members[s])!=1:issue('州',s,'战略区映射',region_members[s],1,'多重或缺失')
    state(*sid,name('state-region',s,1),v['id'],'陆地' if s in hist else '海域',region_members[s],[name('strategic-region',k) for k in region_members[s]],len(v['provinces']),len(v.get('prime_land',[])),len(v.get('impassable',[])),*[v.get(k) for k in 'city port farm mine wood center_province naval_exit_id'.split()],refs.get(v.get('naval_exit_id')),*[v.get(k) for k in 'min_cold_effect max_cold_effect blockade_locator diorama_radius_multiplier diorama_center_offset arable_land subsistence_building arable_resources traits'.split()],[unpack(a['country']) for a in parts],old.get('population'),sloc[s])
for k,a in sorted(totals.items()):
    totres(k,bn(k),sum(key.startswith('STATE_') for key in a),a['cap'],a['start'],a['future'],a['cap']+a['start']+a['future'])
for pr in sorted(set(terrain)|set(allprovs)|lakes|seas|set(owners)):
    keys=allprovs.get(pr,[]);s=keys[0] if keys else '';v=regions.get(s,{})
    records=owners.get(pr,[])
    if len(records)>1:issue('省份',pr,'重复归属',[a[1] for a in records],[a[0] for a in records],'多个开局国家对同一省色有明示定义，保留全部，待游戏内核对')
    so,owner,typ=([k[0] for k in records],[k[1] for k in records],[k[2] or '' for k in records])
    cat='湖泊' if pr in lakes else '海域' if s and s not in hist else '陆地' if s else '未归州'
    if len(keys)>1 or any(x!=s for x in so) or (cat=='陆地' and not owner) or (cat=='未归州') or pr not in terrain:issue('省份',pr,'州与国家',keys,[so,owner,terrain.get(pr)],'检查归属或地形')
    prov(pr,terrain.get(pr),cat,s,sn(s),owner,[cn(k) for k in owner],typ,pr in pname(v.get('prime_land',[])),pr in pname(v.get('impassable',[])),[k for k in 'city farm mine wood port center_province'.split() if norm(v.get(k))==pr],pr in seas)

# 国别索引与开局状态
def color(v):
    return v if not isinstance(v,dict) else [v.get('$type','rgb')]+seq(v.get('$list'))
nations=table('02-国别开局/04-国家定义','所有国家标签与动态槽','国家ID 中文 英文 国家类型 层级 首都 首都名称 主体文化 显式国教 社会等级制 动态槽 国名源于首都 地图色 部队主色 部队辅色 部队第三色 分离主义资格 历史君名计数 有开局记录 定义','M、A、S','普通与动态国家分列标识。空字段不等于零。')
opened=table('02-国别开局/05-国家开局','国家开局资料','国家ID 国家名 开局人口 首都 主体文化 信仰 信仰口径 承认情况 国家层级 政府 宗主国 属国类型 州份数 建筑定义等级和 分摊耕地 分摊资源 分摊潜藏资源 起始资料','A','分割州按省数占比估计。建筑不含运行时生成，宗教缺省以文化默认信仰补充。')
law=table('02-国别开局/06-法律','开局法律','国家ID 国家名 法律组 法律组名 法律ID 法律名 口径 模板 来源','A','国家历史、模板和默认补全分开标识。')
amend=table('02-国别开局/07-修正案','开局修正案','国家ID 国家名 法律组 修正案ID 名称 发起集团ID 发起集团 冷却 来源','A','只记录开局无条件脚本。')
inst=table('02-国别开局/08-机构','开局机构等级','国家ID 国家名 机构ID 机构名 等级 来源','A','只记录明确等级。未记录的机构不能直接推定为零。')
construct=table('02-国别开局/09-已建建筑','开局建筑等级与工艺','国家ID 国家名 州ID 州名 建筑ID 建筑名 等级 生产方式ID 来源','A','按 create_building 条目分行，不含运行时自动创建。')
force=table('02-国别开局/10-编制','开局陆海军编制','国家ID 国家名 编制序号 编制ID 名称 类型 总部 兵种数量 舰只明细 来源','A','序号在本国内从 1 起。数量按编制，舰只名来自历史开局记录。')
unit=table('02-国别开局/11-兵种','开局各国兵种','国家ID 国家名 兵种ID 名称 类型 数量','A','按国别汇总的历史兵种，详见编制表。')
blocs=table('02-国别开局/12-国家集团','开局国家集团','集团ID 中文 领导国 领导国名 成立日 身份ID 身份名 原则 条件原则 显式成员 开局成员含附属 地图色 来源','M、A','条件原则带功能条件，不保证生效。')
dipl=table('02-国别开局/13-外交','开局外交关系与协议','国家ID 国家名 操作 目标国ID 目标国 类型 关系值 月数 参数或值 定义','M','含关系、宿敌、禁运、从属、义务和停战。作用域语句保留在参数中。')
sub=table('02-国别开局/14-附属','宗主与附属关系','宗主ID 宗主名 附属ID 附属名 类型','A','一行一对直接关系。')
for k,v in sorted(countries.items()):
    cap=v.get('capital','')
    nations(k,cn(k),name('country',k,1),v.get('country_type'),v.get('tier'),cap,sn(cap),v.get('cultures'),v.get('religion'),v.get('social_hierarchy'),v.get('dynamic_country_definition')=='yes',v.get('is_named_from_capital'),*[color(v.get(a)) for a in ['color','primary_unit_color','secondary_unit_color','tertiary_unit_color']],v.get('valid_as_home_country_for_separatists'),v.get('regnal_numbers'),k in pol['countries'],kloc[k])
for f in sorted((geo/'common/history/diplomacy').glob('*.txt')):
    for _,_,rows,_ in ast(f):
        for scope,_,commands,_ in rows:
            tag=unpack(scope)
            for k,_,params,ln in commands:
                val=clause.compact(params)
                q=val if isinstance(val,dict) else {}
                target=unpack(q.get('country',''))
                dipl(tag,cn(tag),k,target,cn(target),q.get('type'),q.get('value'),q.get('months'),val,f.name+':'+str(ln))
pb=clause.compact(ast(geo/'common/history/power_blocs/00_power_blocs.txt'))['POWER_BLOCS']
pb={unpack(k):v['create_power_bloc'] for k,v in pb.items() if k.startswith('c:')}
for v in pol['blocs']:
    key=v['leader']; raw=pb.get(key,{})
    blocs(raw.get('name'),v['name'],key,cn(key),raw.get('founding_date'),raw.get('identity'),v['identity'],v['principles'],v['conditionalPrinciples'],[unpack(t) for t in seq(raw.get('member'))],v['members'],color(raw.get('map_color')),v['source'])
# 文化、宗教、人口
culture=table('03-人群与信仰/01-文化','文化主表','文化ID 文化名 英文 传承ID 传承 语言ID 语言 传统 默认信仰ID 信仰 偏好商品 禁忌商品 同化率 文化色 图形族群 民族权重 姓名格式 1.15.1人口 分布州数 主大洲 分洲人口 定义','M、A','规则取 M，A 补充名称与人口。文化分布不等于文化故土。')
cutrait=table('03-人群与信仰/02-文化特质','文化特质与分组','特质ID 中文 类别 组ID 组名','A','传承、语言和传统对应不同的特质。')
relig=table('03-人群与信仰/03-宗教','宗教与传承','宗教ID 中文 英文 传承ID 传承 以此为默认的文化数 开局人口 来源','A','按国家宗教人口汇总，缺省按文化信仰推定。')
accept=table('03-人群与信仰/04-接纳','接纳阈值','状态ID 中文 门槛 来源','A','另见接纳法律规则。')
rights=table('03-人群与信仰/05-接纳法律','接纳评分与权利','法律ID 中文 组 积分系数 效果 权利 来源','A','只列与接纳关联的法律。')
popst=table('03-人群与信仰/06-州文化人口','各州文化人口','州ID 州名 文化ID 文化名 人口 占州人口比例','A','按完整州合并的开局 create_pop 人数。不可反推具体职业。')
popcn=table('03-人群与信仰/07-国别文化人口','各国文化人口','国家ID 国家名 文化ID 文化名 人口 占该国人口比例','A','国家人口按本国管辖部分；不按省份占比分摊。')
popre=table('03-人群与信仰/08-国别信仰人口','各国宗教人口','国家ID 国家名 宗教ID 宗教名 人口 占该国人口比例','A','宗教缺省取文化默认信仰。')
popsum=table('03-人群与信仰/09-州人口','州人口与记录检查','州ID 州名 人口总计 人群记录数 不同文化数 分文化合计 文化合计减总数','A','同一文化可能对应多个游戏内人口组。')
def share(a,b):return round(a/b,10) if b else None
srelig=Counter();bycul=Counter()
for k,b in sorted(pol['countries'].items()):
    if k not in countries:
        issue('国家',k,'无对应国家定义',None,k,'A 中此键为脚本作用域，未计入开局国家')
        assert not (b['population'] or b['states'] or b['buildingRows'] or b['military'])
        continue
    pre=(k,b['name']);a=b['profile'];o=b.get('overlord') or {}
    opened(*pre,b['population'],a['capital'],a['primaryCultures'],a['religion'],a['religionSource'],a['recognition'],a['tier'],a['government'],o.get('country'),o.get('type'),len(b['states']),sum(b['buildings'].values()),round(b['arable'],6),b['resources'],b['hidden'],b['sources'])
    for u in b['subjects']:sub(*pre,u['country'],cn(u['country']),u['type'])
    for g,r in b['laws'].items():
        meta=b['lawOrigins'].get(g,{})
        mode='模板' if meta.get('template') else '历史显式' if g in b['explicitLaws'] else '默认补全'
        law(*pre,g,nm(pol['groupMeta'],g),r,nm(pol['lawMeta'],r),mode,meta.get('template'),meta.get('source'))
    for g,ls in b['amendments'].items():
        for x in ls:amend(*pre,g,x['id'],nm(pol['amendmentMeta'],x['id']),x.get('sponsor'),x.get('sponsorName'),x.get('cooldown'),x['source'])
    for g,r in b['institutions'].items():inst(*pre,g,nm(pol['institutionMeta'],g),r['level'],r['source'])
    for v in b['buildingRows']:construct(*pre,v['state'],sn(v['state']),v['building'],bn(v['building']),v['levels'],v['methods'],v['source'])
    for ix,f in enumerate(b['formations'],1):force(*pre,ix,*[f.get(t) for t in ['id','name','kind','hq','units','ships','source']])
    for g,n in b['military'].items():unit(*pre,g,nm(pol['unitMeta'],g),b['militaryKinds'].get(g),n)
    for g,n in b['cultures'].items():popcn(*pre,g,cun(g),n,share(n,b['population']))
    for g,n in b['religions'].items():popre(*pre,g,rn(g),n,share(n,b['population']));srelig[g]+=n
for k,b in pstate.items():
    total=sum(b['cultures'].values());popsum(k,sn(k),b['population'],b['popRecords'],len(b['cultures']),total,total-b['population'])
    for g,n in b['cultures'].items():popst(k,sn(k),g,cun(g),n,share(n,b['population']));bycul[g]+=n
for k,a in sorted(cultures.items()):
    b=cc['cultures'].get(k,{})
    culture(k,cun(k),b.get('englishName'),a['heritage'],trn(a['heritage']),a['language'],trn(a['language']),a.get('traditions'),a['religion'],rn(a['religion']),a.get('obsessions'),a.get('taboos'),a.get('assimilation_rate'),color(a.get('color')),a.get('graphics'),a.get('ethnicities'),a.get('name_format'),b.get('population'),b.get('stateCount'),b.get('mainContinent'),b.get('continentPopulation'),cloc[k])
    if b.get('population')!=bycul[k]:issue('文化',k,'州加总与文化记录',bycul[k],b.get('population'),'A 内部人口交叉对照')
for k,b in cc['traits'].items():cutrait(k,b['name'],b['type'],b['group'],b['groupName'])
for k,b in cc['religions'].items():relig(k,b['name'],cc['englishReligions'].get(k),b['heritage'],pol['religionMeta'].get(k,{}).get('heritage'),sum(t['religion']==k for t in cultures.values()),srelig[k],b['source'])
for b in cc['statuses']:accept(b['id'],b['name'],b['threshold'],b['source'])
for k,b in cc['laws'].items():rights(k,b['name'],b['group'],b['coefficients'],b['effects'],b['rights'],b['source'])
# 人物
pers=table('04-人物与组织/01-人物','历史人物与具名模板','人物ID 名称 史实标志 类别 状态 开局关联国家 意识形态ID 意识形态 文化ID 文化 宗教ID 宗教 出生日期 去世日期 年龄字段 女性 角色 利益集团ID 利益集团 家乡州ID 家乡 个人特质 创建时覆盖 来源','A','档案库未纳入泛用随机模板，空字段表示无值。家乡含来源推定。')
assoc=table('04-人物与组织/02-人物国别','人物与国家联系依据','人物ID 名称 国家ID 国家名 依据','A','按模板文件、标识和开局等原因归类，不能据此断定国籍。')
usage=table('04-人物与组织/03-登场引用','角色登场与引用','人物ID 名称 国家ID 国家名 开局引用 带条件 出处','A','脚本引用处不代表实际登场。')
ctrait=table('04-人物与组织/04-人物特质','角色特质','特质ID 名称 类别 关联人数 替代项 任务 条件 来源','A','数值分拆见人物修正表。')
ceff=table('04-人物与组织/05-人物修正','角色特质修正','特质ID 名称 作用域 修正ID 修正名称 值 百分比','A','按作用域分列。')
roles=table('04-人物与组织/06-角色','角色与集团索引','类型 ID 名称 来源','A','用 ID 与人物表连接。')
ideo=table('04-人物与组织/07-意识形态','意识形态','意识形态ID 名称 类别 关联人物数 条件 立场 来源','A','按法案及其他政治对象区分立场。')
for b in char['characters']:
    a=(b['id'],b['name']);pers(*a,b['historical'],b['kind'],b['status'],b['openingCountries'],b['ideology'],nm(char['ideologies'],b['ideology']),b['culture'],cun(b['culture']),b['religion'],rn(b['religion']),b['birthDate'],b['deathDate'],b['age'],b['female'],b['roles'],b['interestGroup'],nm(char['interestGroups'],b['interestGroup']),b['home'],sn(b['home']),b['traits'],b['creationOverrides'],b['source'])
    for v in b['countries']:assoc(*a,v['country'],cn(v['country']),v['reason'])
    for v in b['references']:usage(*a,v['country'],cn(v['country']),v['opening'],v['conditional'],v['source'])
for k,v in char['traits'].items():
    ctrait(k,v['name'],v['kind'],v['characterCount'],v['replaces'],v['missions'],v['conditions'],v['source'])
    for s,ls in v['effects'].items():
        for x in ls:ceff(k,v['name'],s,x['id'],x['name'],x['value'],x.get('percent'))
for cls,n in [('roles','角色'),('interestGroups','利益集团')]:
    for k,v in char[cls].items():roles(n,k,v['name'],v['source'])
for k,v in char['ideologies'].items():ideo(k,v['name'],v['kind'],v['characterCount'],v['conditions'],v['stances'],v['source'])


# 逐项核对和输出
checks=table('00-核查/03-交叉校验','完整性检查','指标 左值 右值 结论 复核方式','M、A、S','仅复核静态数据，无法推断游戏运行时结果。')
def check(k,l,r,info):
    checks(k,l,r,'一致' if l==r else '需复核',info)
    if l!=r:raise ValueError((k,l,r))
nationids=set(pol['countries'])&countries.keys()
ownerids={t[1] for ls in owners.values() for t in ls}
check('陆地州',len(set(hist)&set(pstate)),len(hist),'M 开局州与 A 人口州的 ID 交集对照 M')
check('三方资源州',len(set(regions)&set(vstate)),len(regions),'M 全州与 S 原版州的 ID 交集对照 M')
check('定额或总发现量差异',sum(v[2] in ('定额','发现量合计') for v in book['00-核查/02-差异与缺项'][-1]),0,'逐州逐资源核对 M 与 S，含初始发现量')
check('战略区唯一覆盖',sum(len(region_members[s])==1 for s in regions),len(regions),'含海域')
check('地形及州省色集合',len((set(allprovs)|lakes)^set(terrain)),0,'地形表和州省份加湖泊的对称差')
check('领土涉及国家与国别开局',len(nationids^ownerids),0,'M 与 A 的实际开局国家集合对称差')
check('陆地省色全部有归属声明',len(owners),sum(pr[2]=='陆地' for pr in book['01-空间与资源/02-省份'][-1]),'重复声明作为集合只计一次')
check('分州文化人口',sum(bycul.values()),sum(x['population'] for x in pstate.values()),'全部州按文化加总与州总数')
check('分国宗教人口',sum(srelig.values()),sum(v['population'] for v in pol['countries'].values()),'同一批历史人口两种聚合')
check('世界总人口',sum(srelig.values()),sum(bycul.values()),'国家分信仰和整州分文化求和')
check('人物唯一 ID',len(set(c['id'] for c in char['characters'])),len(char['characters']),'模板和内联角色 ID')
check('建筑等级明细合计',sum(c['levels'] for x in pol['countries'].values() for c in x['buildingRows']),sum(sum(x['buildings'].values()) for x in pol['countries'].values()),'明示建筑与国别汇总')
check('外交合法国家',sum(v[0] not in countries or bool(v[3]) and v[3] not in countries for v in book['02-国别开局/13-外交'][-1]),0,'国家作用域与目标国家核验')
path_summary=out/'README.md'
duplicate=sum(len(v)>1 for v in owners.values())
summary=[
'# 原版世界与 1836 年开局',
'',
f'本目录按对象拆分为 {len(book)} 张 CSV，共 {sum(len(v[-1]) for v in book.values()):,} 条明细与核查记录。每张表有独立粒度，记录数不可相加当作实体数。汉字名称用于检索，跨表匹配应使用 ID。文件采用 UTF-8 BOM。竖线分隔短列表，嵌套属性保留 JSON。空白单元格表示来源未提供该值。年份和人数均沿用原版记录。',
'',
'## 如何查一条设定',
'',
'- 查资源供给时，从[世界容量合计](01-空间与资源/11-世界资源汇总.csv)进入[州容量](01-空间与资源/06-州资源明细.csv)，用州 ID 和资源建筑 ID 在[开局已建等级](02-国别开局/09-已建建筑.csv)定位实际建设。资源上限和现有产能是两个变量。发现资源需区分开局已发现和待发现，枯竭后转换不能同时累加。',
'- 查分割州时，先查[领土](02-国别开局/01-领土.csv)，再查[省份](01-空间与资源/02-省份.csv)的地形、港口和显式归属。州人口使用完整州口径，国家人口使用各国管辖部分。不能把整州人口重复分给所有国家。',
'- 查社会约束时，先在[国家开局](02-国别开局/05-国家开局.csv)定位国家，关联[法律](02-国别开局/06-法律.csv)、[接纳规则](03-人群与信仰/05-接纳法律.csv)、[文化人口](03-人群与信仰/07-国别文化人口.csv)、[宗教人口](03-人群与信仰/08-国别信仰人口.csv)和[人物](04-人物与组织/01-人物.csv)。所属、宣称、故土和实际居民分开存放。',
'',
'## 范围与差异',
'',
f'- M 包含 {len(hist):,} 个陆地州、{len(regions)-len(hist):,} 个海域、{len(terrain):,} 个省色地形键（含 {len(lakes)} 个湖泊）、{len(sr)} 个战略区域和 {len(areas)} 个地理区域。战略区域划分世界，地理区域可相互覆盖。保留地图层级、地形、地标与定义引用。未包含地图图像或矢量图形、海陆寻路网络及邻接表。',
f'- {len(countries)} 个国家定义含 {sum("dynamic_country_definition" in d for d in countries.values())} 个动态占位。M 领土标签与 A 合法开局国名单相同，共 {len(nationids)} 国。A 的国家表另有三个脚本作用域键，不计作国家。{duplicate} 个不同省色在多个国家的 owned_provinces 里同时列出，全部列出候选，不裁定实际控制权。相关州份比例相加可能超过 1。详见[差异表](00-核查/02-差异与缺项.csv)。',
f'- A 的世界开局人口按州文化和国家宗教分别合计均为 {sum(bycul.values()):,} 人。资料只支持这些聚合切面，不能还原逐 POP 的职业、识字、财富、宗教、文化和州份联合分布。国别资源按分割州省份数占比估算。脚本开局、存档运行状态和游戏内动态生成应分开处理。',
f'- A 包含 {len(char["characters"])} 条人物档案，混合历史模板和内联人物。原提取方排除了 {char["counts"]["excludedGeneric"]} 个通用模板，未执行条件分支。国别分类和家乡包含推断。保留主要事实与出处，不含肖像、DNA、完整姓名池、原文剧情或完整脚本。',
'- 州特质绑定取 M 的每段 traits，含重复块。S 在桑给巴尔、托木斯克和图瓦三地只记录首段，已在差异表列示。A 为较早版本，存在可种建筑和耕地差异。A 国别初始建筑资料也可能与后续补丁不同。未将 Tech & Res 覆盖或其他模组改动混入本组表。',
'',
'## 输入与复核',
'',
f'- M 为 [Licarious/Vic3MapCSharp 的地图工具输入样本](https://github.com/Licarious/Vic3MapCSharp/tree/b4084663c7a9cdcf73a44ef127e7aa21b26da7c9/_Input)。按 1.15 系列样本标注，非经本机游戏目录确认的精确版本。{len(files)} 个文件中有 {identical} 个与 A 的 1.15.1 来源指纹相同。其余文件也出现在 [1.15.3 文件变更清单](https://github.com/Victoria-3-Modding-Co-op/Modding-Digests/blob/HEAD/1.15.3/changes_files.md)。',
'- A 为 [producing-sow/victoria3-encyclopedia](https://github.com/producing-sow/victoria3-encyclopedia/tree/1b282408f1424d153202703d25b8d60d8c988807) 原版 1.15.1。使用 data.js、map-data.js、geopolitics-data.js、cultures-data.js、characters-data.js 和 history/20261115-155517-601648-211f7b0b/source-hashes.json。',
'- S 为 [Schimotzki/Vic3database](https://github.com/Schimotzki/Vic3database/tree/8281a037d81b3829f9b51db84f0edae8aea7580f) 的 1.15.3 原版事实对照。仅使用 site/seo-meta/meta-vic3.json 的名称与 site/explorable-real-world-resources/data-regions-vanilla.js 的原版州资源字段。该文件头注明来自原版 state_regions，未引入真实资源模组。',
'- [生成脚本](../../90-工具/vanilla_world.py) 依赖同目录 clause.py。复算命令为 ' +chr(96)+'python vanilla_world.py <缓存目录> <输出目录>'+chr(96)+'，缓存目录下按 Vic3MapCSharp、victoria3-encyclopedia、Vic3database 三个仓库名分放上述相对路径。脚本离线解析，不执行网页代码。运行后先检查[核查结果](00-核查/03-交叉校验.csv)和[文件指纹](00-核查/01-源码指纹.csv)。',
'']
prev=None
for label,(title,cols,source,notes,rows) in sorted(book.items()):
    dest=out/(label+'.csv');dest.parent.mkdir(parents=True,exist_ok=True)
    with dest.open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f);writer.writerow(cols);writer.writerows(rows)
    with dest.open('r',encoding='utf-8-sig',newline='') as f:
        reader=csv.reader(f);assert next(reader)==cols
        assert sum(1 for r in reader if len(r)==len(cols))==len(rows)
    sec=label.split('/')[0]
    if sec!=prev:
        summary.extend(['','## '+sec,'','| 表 | 行数 | 来源 | 口径 |','|---|---:|---|---|']);prev=sec
    summary.append(f'| [{title}]({label}.csv) | {len(rows):,} | {source} | {notes} |')
path_summary.write_text('\n'.join(summary)+'\n','utf8')
print(f'{len(book)} CSV / {sum(len(v[-1]) for v in book.values())} rows / {len(nationids)} starting countries / {sum(srelig.values())} people')

