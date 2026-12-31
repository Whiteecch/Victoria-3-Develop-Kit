"""为原版 1.15.1 指纹清单建立逐目录的业务覆盖索引。"""
from pathlib import Path
from taxonomy import CATS,FAMILIES
from collections import Counter, defaultdict
import json, csv, argparse, re
pa=argparse.ArgumentParser(description=__doc__)
pa.add_argument('source',type=Path,help='source-hashes.json 或收录它的缓存根目录')
pa.add_argument('design',type=Path,nargs='?',default=Path(__file__).resolve().parents[1])
opt=pa.parse_args()
src=opt.source
if src.is_dir():src=src/'victoria3-encyclopedia/history/20261115-155517-601648-211f7b0b/source-hashes.json'
root=opt.design;out=root/'01-资料与边界';out.mkdir(exist_ok=True,parents=True)
scope={p:h for p,h in json.loads(src.read_bytes()).items() if p.startswith(('game/common/','game/map_data/'))}
def rows(p):
    with p.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
cover={r['类型']:r for r in rows(root/'05-叠加核对/两层覆盖.csv')}
known={r['原数据路径']:r for r in rows(root/'06-专项表/原版世界/00-核查/01-源码指纹.csv')}
titles={n[:2]:n for n in FAMILIES}
meta={k:(fam,label[3:],k) for k,(fam,label) in CATS.items()}
extras="""
03 acceptance_statuses 人群接纳阈值 acceptance
12 ai_regional_objectives AI区域目标
12 ai_ship_categories AI舰艇类别偏好
12 ai_strategic_region_stance_types AI战略区域姿态
13 alert_groups 警示分组
13 alert_types 警示条件与类型
10 battle_conditions 陆战战况
06 character_interactions 人物互动与可用条件
06 character_roles 人物身份与职务
06 character_templates 人物创建模板 characters
13 coat_of_arms/coat_of_arms 纹章图案组合 coat_of_arms
13 coat_of_arms/options 纹章可选项
13 coat_of_arms/template_lists 纹章模板组
09 cohesion_levels 集团凝聚力分级
10 combat_unit_experience_levels 部队经验等级
10 combat_unit_groups 战斗单位分组
10 commander_orders 指挥官命令
10 commander_ranks 指挥官军衔
02 company_charter_types 公司特许权类型
12 console_command_macros 控制台命令宏
06 country_creation 新国家生成条件
06 country_formation 国家统一与组建条件
06 country_ranks 国家位阶
06 country_types 国家类型规则
13 culture_graphics 文化外观分组
13 defines/jomini 引擎提示与图形参数
09 diplomatic_catalyst_categories 外交催化剂类别
06 discrimination_trait_groups 传承与语言等特征分组 culture_families
06 discrimination_traits 文化与歧视特征 culture_traits
13 dna_data 人物外貌预设
02 dynamic_company_names 动态公司名称
13 dynamic_country_map_colors 动态国家地图颜色
09 dynamic_treaty_names 动态条约名
13 effect_localization 效果文本规则
13 ethnicities 人物外貌族群
11 game/common 成就分组根文件
05 game/map_data 地图基础文件
05 game/map_data/state_regions 州与海域定义 state_regions
13 genes 人物外观参数
13 glossary 术语表
07 government_types 政体类型与成立条件
12 history/ai 开局AI目标与侧重
04 history/buildings 开局建筑等级与工艺 history_buildings
06 history/characters 开局人物创建与条件 characters
10 history/conscription 开局征兵中心
06 history/countries 各国开局制度与历史状态 country_start
06 history/cultures 开局文化状态
09 history/diplomacy 开局外交协定与关系 history_diplomacy
09 history/diplomatic_plays 开局外交博弈
11 history/global 全局初始脚本 history_global
07 history/government_setup 通用政府初始化
07 history/governments 指定国家初始政府
08 history/lobbies 开局游说团
10 history/military_deployments 开局军队部署
10 history/military_formations 开局军队和舰队编制
08 history/political_movements 开局政治运动
06 history/pops 各州开局人群记录
06 history/population 各国人口初始参数
09 history/power_blocs 开局国家集团成员与原则 history_power_blocs
04 history/production_methods 特定建筑开局生产方式
05 history/states 开局分省归属与文化故土 history_states
02 history/trade 历史贸易初始化
09 history/treaties 开局条约
09 interest_tier_types 战略利益等级
13 labels 地图或界面标签
07 legitimacy_levels 政府合法性等级
09 liberty_desire_levels 附属国独立倾向分级
13 map_interaction_types 地图交互方式
13 map_mode_defaults 地图模式默认值
13 map_notification_types 地图通知类型
10 military_formation_flags 军事编制旗帜
10 naval_battle_conditions 海战战况
10 naval_mission_types 舰队任务
11 objective_subgoal_categories 游戏目标子任务分组
11 objective_subgoals 游戏目标子任务
11 objectives 游戏目标
09 opinion_modifiers 外交好感修正
08 political_movement_categories 政治运动分类
13 power_bloc_coa_pieces 集团徽记组件
13 power_bloc_map_textures 集团地图纹理
09 power_bloc_names 集团名称
09 proposal_types 提案类型
06 regional_exile_pools 区域流亡人物池
12 scripted_lists 脚本对象列表
12 scripted_rules 脚本化规则
10 ship_groups 舰种分组
10 ship_veterancy_levels 舰艇经验等级
03 social_classes 社会阶级
05 strait_definitions 海峡与通行
01 technology/eras 科技时代与研究成本 eras
01 technology/technologies 科技与前置 technologies
05 terrain 地形类别与属性
05 terrain_manipulators 地形调整规则
05 terrain_manipulators/provinces 省份地形调整
13 themes 表现主题
05 travel_network 移动与连接网络
13 trigger_localization 条件文本规则
11 tutorial_lesson_chains 教学任务链
11 tutorial_lessons 教学课程
10 war_goal_types 战争目标类型 war_goals
"""
for line in extras.strip().splitlines():
    n,k,label,*key=line.split()
    meta[k]=titles[n],label,(key[0] if key else k.replace('/','_'))
detail={
'pop_types':'人口/职业与资质','pop_needs':'人口/消费替代与份额','buy_packages':'人口/财富档需求量',
'technology/technologies':'研究/科技与前置','goods':'经济/商品价格对照','buildings':'经济/建筑与建造条件',
'production_methods':'经济/投入产出与岗位明细','production_method_groups':'经济/建筑到生产方式',
}
for idx,category,series in [
('01','空间与资源','game/map_data/state_regions:01-州与海域 strategic_regions:03-战略区域 geographic_regions:04-地理区域 state_traits:08-州特质'),
('02','国别开局','history/states:01-领土 country_definitions:04-国家定义 history/countries:05-国家开局 history/buildings:09-已建建筑 history/military_formations:10-编制 history/power_blocs:12-国家集团 history/diplomacy:13-外交'),
('03','人群与信仰','cultures:01-文化 discrimination_traits:02-文化特质 discrimination_trait_groups:02-文化特质 religions:03-宗教 acceptance_statuses:04-接纳 history/pops:06-州文化人口'),
('04','人物与组织','character_templates:01-人物 history/characters:03-登场引用 character_traits:04-人物特质 character_roles:06-角色 ideologies:07-意识形态')]:
    for pair in series.split():
        k,f=pair.split(':');detail[k]=f'原版世界/{idx}-{category}/{f}'
mapfiles={'default.map':'海陆、湖泊与地图入口','adjacencies.csv':'跨海峡和特殊邻接','heightmap.png':'高程原图','indirection_heightmap.png':'高程重定向索引','packed_heightmap.png':'高程分块图','province_terrains.txt':'省色对应地形','provinces.png':'省界颜色图','rivers.png':'河流栅格图'}
grouped=defaultdict(list);idx=[];summ=[];states=Counter()
for file,digest in sorted(scope.items()):
    path,fn=file.rsplit('/',1)
    k=path.removeprefix('game/common/')
    fam,title,typ=meta[k]
    target=detail.get(k,'')
    if k=='game/map_data':
        title=mapfiles[fn]
        if fn in ('default.map','province_terrains.txt'):target='原版世界/01-空间与资源/02-省份'
    if k=='defines' and fn not in ('00_ai.txt','00_defines.txt'):typ='';title='引擎显示或音频参数'
    record=cover.get(typ,{})
    n=int(record.get('原版行',0));nt=int(record.get('原版含仅标题项',0))
    mark=known.get(file,{}).get('比较','未逐文件对照')
    if mark=='相同':status='同指纹输入'
    elif mark=='不同':status='异指纹输入'
    elif n>nt:status='类别摘要'
    elif target:status='专项汇总'
    elif n:status='仅名称索引'
    else:status='仅文件清单'
    states[status]+=1
    link=''
    if target:
        link='06-专项表/'+target+'.csv'
        assert (root/link).exists(), link
    info='开局历史' if k.startswith('history/') else '地图与空间' if file.startswith('game/map_data/') else '通用设定'
    if k in ['history/characters','character_templates']:info+='（人物引用和模板共用人物大类）'
    linkid=typ if record else ''
    idx.append([fam,info,title,'1.15.1',path,fn,file,digest,status,mark,linkid,n,nt,link,int(record.get('模组行',0))])
    grouped[(fam,info,path)].append((title,status,linkid,link))
assert len(idx)==len(set(i[6]for i in idx))==3217 and all(re.fullmatch('[a-f0-9]{64}',r[7]) for r in idx)
with (out/'原版文件目录.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f)
    w.writerow('一级系统 二级层次 业务含义 索引版本 目录 文件名 原始路径 SHA256 覆盖标记 M来源指纹对照 两层覆盖类型 原版类别总行数_不可累加 其中名称行_不可累加 专项表_按design根定位 模组类别总行数_不可累加'.split())
    w.writerows(sorted(idx))
parts=['# 原版文件范围与资料缺口','',f'从 [1.15.1 文件指纹清单](https://github.com/producing-sow/victoria3-encyclopedia/blob/1b282408f1424d153202703d25b8d60d8c988807/history/20261115-155517-601648-211f7b0b/source-hashes.json) 中筛出 game/common 和 game/map_data 下 {len(grouped)} 个直接父目录的 {len(idx):,} 个文件。包含 {sum("/history/" in r[6] for r in idx):,} 个历史文件，分为 {sum(k[2].startswith("game/common/history/") for k in grouped)} 个子目录。这里的数字仅适用于该清单。events、gui、localization 等目录不在本次指纹范围内。','',
'[逐文件路径与 SHA-256](原版文件目录.csv) ｜ [分类数据覆盖](../05-叠加核对/两层覆盖.csv) ｜ [原版世界专项](../06-专项表/原版世界/README.md)','',
'## 读表规则','',
'文件清单记录出处，不能据此声称已读取全部原文件。只有地图工具 M 的 48 个输入能直接按路径核对指纹，其余均按资料类别判断。每个文件只计入一个覆盖标记，优先标明指纹，其次为类别摘要、专项汇总、名称或目录索引。','',
'| 标记 | 文件数 | 判断依据 |','|---|---:|---|']
for k,desc in [('同指纹输入','M 输入和原版指纹相同，可直接比对文件。'),('异指纹输入','M 有同路径文件，但内容指纹与 1.15.1 不同。'),('类别摘要','原版大类存在数值、规则或条件。不能证明本路径的每一行已提取。'),('专项汇总','可查相关专项表，未认定已逐行提取该历史脚本。'),('仅名称索引','大类只有名称或标题。'),('仅文件清单','没有可归到这个原版类别的独立数据。即使模组有同类定义，也未算作原版覆盖。')]:
    parts.append(f'| {k} | {states[k]:,} | {desc} |')
parts+=['','CSV 中的类别总数沿用《两层覆盖》，相同类型会重复出现，不可跨文件累加。历史人物和人物模板使用同一组人物记录。开局建筑和军队编制可查汇总，逐 POP 职业、分国初始人口参数、即时军队部署和历史贸易等不能用其他表替代。M、A、S、H 的版本口径按各数据表说明执行。','',
'目录默认相对于 game/common，地图目录显示 map_data 前缀。目录下多种状态并存时分别列出数量。专项链接打开有代表性的直接关联表。']
prev=''
for (family,info,path),items in sorted(grouped.items()):
    if prev!=family:
        parts+=['','## '+family,'','| 目录 | 业务含义 | 文件 | 覆盖 | 大类或专项 |','|---|---|---:|---|---|']
        prev=family
    desc='、'.join(dict.fromkeys(v[0] for v in items))
    if path=='game/map_data':desc='地形、省份、海陆与邻接等基础文件'
    statuses='，'.join(f'{k} {v}' for k,v in Counter(x[1] for x in items).items())
    links=list(dict.fromkeys(x[2] for x in items if x[2]))
    links += ['[专项](../'+k+')' for k in dict.fromkeys(x[3] for x in items if x[3])]
    folder=path.removeprefix('game/common/').removeprefix('game/')
    parts.append('| '+folder+' | '+desc+' | '+str(len(items))+' | '+statuses+' | '+(' · '.join(links) or '—')+' |')
(out/'原版文件范围.md').write_text('\n'.join(parts)+'\n',encoding='utf-8')
print(len(idx),len(grouped),states)

