"""基于已出表的领域交叉索引与资料一致性检查。"""
import graphlib,sys,sqlite3,json,csv,hashlib,collections,io
from pathlib import Path
D=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
O=D/'06-专项表';S=D/'05-叠加核对'
def load(path):
 with path.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def write(path,labels,rows):
 path.parent.mkdir(parents=True,exist_ok=True)
 with path.open('w',encoding='utf-8-sig',newline='') as f:
  writer=csv.writer(f);writer.writerow(labels.split('|'));writer.writerows(rows)
def get(p):return load(O/(p+'.csv'))
def join(xs):return ' | '.join(sorted(set(xs)))
c=sqlite3.connect(D/'07-结构化数据/设定库.sqlite3')
names={(k,i):n for k,i,n in c.execute("select kind,id,name from entry where layer in ('原版','Tech & Res')")}
def label(k,i):return names.get((k,i),i)
def named(k,vs):return join(label(k,x)+' ['+x+']' for x in vs)
def many():return collections.defaultdict(set)
pm_b=many();b_pm=many();products=many();used=many();jobs=many();qual=many();stores=many();people=many();mil=many()
for row in get('经济/建筑到生产方式'):
 a,b=row['生产方式ID'],row['建筑ID'];pm_b[a].add(b);b_pm[b].add(a)
for row in get('关联/逐州资源基数与增量'):stores[row['建筑ID']].add(row['州ID'])
for row in get('人口/消费替代与份额'):people[row['可替代商品ID']].add(row['需求ID'])
for k,i,g in c.execute("select kind,id,target_id from relation where relation='原版军事物资'"):mil[g].add(label(k,i))
for r in get('经济/方式单级静态候选'):
 p=r['方式ID'];obj=r['对象']
 if not r['净变化量'] or float(r['净变化量'])<=0:continue
 {'投入':used,'产出':products,'岗位':jobs}[r['方向']][obj].add(p)
def facilities(pms):return set().union(*(pm_b[p] for p in pms))
raw=[]
for g in get('经济/商品价格对照'):
 i=g['ID'];pr=facilities(products[i]);consumer=facilities(used[i]);related=pr&set(stores)
 roles=[name for flag,name in [(related,'资源建筑可产'),(used[i],'生产投入'),(people[i],'居民消费'),(mil[i],'军事物资'),(products[i],'方式产出')] if flag]
 raw.append([i,g['名称'],g['模组类别'] or g['原类别'],g['候选基价'],'、'.join(roles),len(pr),len(consumer),named('buildings',related),named('buildings',pr),named('buildings',consumer),named('pop_needs',people[i]),join(mil[i]),join(products[i]),join(used[i])])
write(O/'经济/原料与商品用途反查.csv','商品ID|名称|内置分类|基价|按实际用途多选|生产建筑数|消耗建筑数|有州资源记录且可产的建筑|生产建筑|消耗建筑|人群需要|原版军事用途|正产出方式ID|正投入方式ID',raw)
write(O/'人口/职业到岗位与培训.csv','职业ID|职业名|资质门槛|有正岗位的方式数|关联建筑数|相关建筑|生产方式ID',([i,label('pop_types',i),row['门槛'],len(jobs[i]),len(facilities(jobs[i])),named('buildings',facilities(jobs[i])),join(jobs[i])] for row in get('人口/职业与资质') for i in [row['职业ID']]))
roles=many();deps=many();parents=many();unlocks=many()
for k,i,t,g in c.execute("select kind,id,relation,target_id from relation where target_kind='technologies'"):
 if k=='technologies' and t=='需科技':deps[i].add(g);parents[g].add(i)
 elif t=='需科技':unlocks[g].add(label(k,i)+' ['+i+']')
for r in get('专利与研究/科技与专利部门'):roles[r['科技ID']].add(r['部门'])
d=get('研究/科技与前置');tech={r['科技ID'] for r in d};g=graphlib.TopologicalSorter()
for x in sorted(tech):g.add(x,*sorted(deps[x]))
reach={}
for x in g.static_order():reach[x]=deps[x].union(*(reach[t] for t in deps[x]))
write(O/'研究/科技可达性与用途.csv','ID|科技|时代|类别|前置数|所有祖先数|直接后续|专利部门|直接门槛用途|去重祖先ID',([x,r['科技名'],r['T&R时代'],r['原生类别'],len(deps[x]),len(reach[x]),named('technologies',parents[x]),join(roles[x]),join(unlocks[x]),join(reach[x])] for r in d for x in [r['科技ID']]))
lawmap=many()
for k,i,t,g in c.execute("select kind,id,relation,target_id from relation where target_kind='laws'"):
 if t not in ('原版开局法律','原版适用法','原版母法'):lawmap[g].add(t+' '+label(k,i)+' ['+i+']')
l=[]
for i in sorted(id for k,id in names if k=='laws'):
 pair={z:json.loads(r) for z,r in c.execute("select layer,fields from entry where kind='laws' and id=?",(i,))}
 rec=pair.get('Tech & Res',{});first=pair.get('原版',{})
 grp=rec.get('group',first.get('group',''))
 l.append([i,label('laws',i),grp,label('law_groups',grp),first.get('台账_1.15.3',{}).get('progressiveness'),rec.get('progressiveness'),first.get('institution'),rec.get('institution'),join(lawmap[i])])
write(O/'政治/法律与产业条件.csv','法律ID|名称|组ID|组名|原进步性|模组明示进步性|原机构|模组明示机构|直接关联及脚本条件',l)
ck=[]
def check(title,observed,want):
 ck.append([title,str(observed),str(want),'通过' if observed==want else '待查'])
check('数据库完整性',c.execute('pragma integrity_check').fetchone()[0],'ok')
check('各分类 JSONL 总行数',sum(sum(1 for _ in p.open(encoding='utf8')) for p in D.rglob('*.jsonl') if p.parent.parent.name[:2] in ['03','04','08','09']),c.execute('select count(*) from entry').fetchone()[0])
check('全部关系端点有同类对象',c.execute("""select count(*) from relation r where not exists(select 1 from entry e where e.kind=r.target_kind and e.id=r.target_id) or not exists(select 1 from entry e where e.kind=r.kind and e.id=r.id)""").fetchone()[0],0)
check('已列入解析审计的 T&R 文本数',sum(r['来源']=='R' for r in load(S/'文件解析审计.csv')),399)
check('语法解析提示',sum(r['解析提示']!='[]' for r in load(S/'文件解析审计.csv')),0)
check('受检字段引用待核',len(load(S/'引用待核.csv')),0)
check('科技拓扑序覆盖全部节点',len(reach),len(tech))
check('与专利及协定脚本的科技并集对称差',len(tech^{r['科技ID'] for r in get('专利与研究/协定科技范围')}),0)
check('不重复时代基价档',len({r['T&R时代'] for r in d}),11)
check('各科技分支ID',sorted(set(r['原生类别'] for r in d)),['military','production','society'])
check('商品集合',len(raw),92)
check('居民消费预算表财富档覆盖',len(set(r['财富等级'] for r in get('人口/财富档需求量'))),99)
check('职业及资质',len(get('人口/职业与资质')),15)
check('州资源表开局增量含水',sum(int(r['T&R开局增加']) for r in get('关联/逐州资源基数与增量')),5015+11152)
check('州资源表后续增量',sum(int(r['T&R后续阶段新增']) for r in get('关联/逐州资源基数与增量')),57784-5015)
check('研究部门',len(get('专利与研究/部门总表')),14)
check('省级分布记录',len(get('原版世界/01-空间与资源/02-省份')),40875)
check('法律候选键',len(l),176)
write(S/'静态校验.csv','检查|实际|预期|状态',ck)
print('静态校验',len(ck),[a for a in ck if a[3]!='通过'])
assert all(a[3]=='通过' for a in ck)
c.close()
