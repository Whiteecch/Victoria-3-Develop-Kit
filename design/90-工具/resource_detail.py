"""Extract state-specific Tech & Res resource deltas, distinct from baseline and current production.

For the author snapshot identified in .metadata.  No dependencies outside Python 3.10+.
Run as python resource_detail.py PATH_TO_TECH_RES OUTPUT_DIR.
"""
from __future__ import annotations

import argparse
import csv
import re
from pathlib import Path
from collections import defaultdict, Counter

Q = "common/scripted_effects/ztr_quota_effects.txt"
W = "common/scripted_effects/ztr_resource_creation_scripts.txt"
V = "common/scripted_effects/ztr_mr_state_traits_scripts.txt"
S = ".metadata/states_list.txt"
EX = "common/scripted_effects/ztr_extraction_story_effects.txt"
EV = "events/ztr_extraction_story_events.txt"
EVT = "common/scripted_triggers/ztr_extraction_triggers.txt"
ON = "common/on_actions/ztr_extraction_on_actions.txt"
FARM = "events/ztr_arable_land.txt"
FARMS = "common/script_values/ztr_general_value.txt"
ME = "events/middle_east/middle_east_events.txt"

# The stage names are resource families. The IDs belong to the producing building.
MINES = {
    'building_iron_mine': ('铁矿', 'iron'),
    'building_sulfur_mine': ('硫矿', 'sulfur'),
    'building_copper_mine': ('铜矿', 'copper'),
    'building_commonores_mine': ('普通矿石', 'commonores'),
    'building_bauxite_mine': ('铝土矿', 'bauxite'),
    'building_advancedores_mine': ('先进矿石', 'advancedores'),
    'building_uranium_mine': ('铀矿', 'good_uranium'),
    'building_natural_gas_rig': ('陆上天然气', 'gas'),
    'building_offshore_gas_rig': ('海上天然气', 'gas'),
    'building_rare_earths_mine': ('稀土', 'rare_earths'),
    'building_oil_rig': ('石油', 'oil'),
}
ZONE = '西欧 南欧 东欧 北非 撒哈拉以南非洲 北美洲 中美洲 南美洲 中东 中亚 印度 东亚 印度尼西亚 澳大拉西亚 西伯利亚 俄罗斯 海域'.split()
TECH = {
    'electrical_capacitors':'电容器', 'bauxite_processing':'铝土矿加工', 'quartz_glass':'石英玻璃',
    'verrier_modern_physics_tech':'现代物理学', 'natural_gas_extraction':'天然气开采',
    'selective_mineral_extraction':'选择性矿物开采', 'gas_turbine':'燃气轮机', 'thermal_cracking':'热裂化',
    'silicon':'硅', 'heavy_machinery':'重型机械', 'rare_earths':'稀土', 'horizontal_drilling':'水平钻井',
    'offshore_drilling':'海上钻井', 'hydraulic_fracturing':'水力压裂', 'high_pressure_grinding_rolls':'高压辊磨机',
    'mine_precision_blasting':'矿山精准爆破', 'autonomous_and_remote_ops_mining':'自主与远程采矿',
}
WATER = {'arid':'干旱', 'normal':'一般', 'humid':'湿润', 'very_humid':'极湿润', 'hydroelectric':'水电资源区'}
STORIES = [
    ('深部矿脉', '选择性矿物开采、繁荣矿业公司、已整合州动乱低于30%，指定矿场至少20级且就业率至少75%，另受法律限制'),
    ('矿石出口', '重型机械、保护主义或孤立主义、整合州至少30级铁矿或铜矿，相关商品至少低于基价10%'),
    ('矿业开发走廊', '重型机械，整合州人口不足100万，市场接入不足或基础设施短缺，矿场至少20级'),
    ('尾矿坝溃决', '重型机械，铜铁、普通矿石或铝土矿至少20级。禁高污染采矿或积极修复法可阻止'),
    ('煤坑关闭', '天然气开采，已整合州煤矿至少20级且亏损或就业率低于50%'),
    ('石油基金', '天然气开采或热裂化，油气田至少20级且盈利，未违约且债务比例低于50%'),
    ('矿区迁镇', '高压辊磨机，整合州非气井矿业至少40级，城市中心至少20级，未搬迁'),
    ('矿区用水', '特大干旱，所在州铜矿或铁矿至少10级，尚未处理过用水事件'),
    ('石油特许权', '本国未研究抽油机，存在未开发石油及满足技术、利益或关系条件的外国列强'),
    ('海上开采许可', '海上钻井，天然气至少高于基价10%，有海上潜力的州现有钻井少于5级，未禁高污染采矿'),
    ('油价冲击', '热裂化、和平时期、石油至少高于基价50%，全国均无10级及以上油井'),
    ('石油权利金', '非计划经济，油价未低于基价5%及以上，至少30级盈利油井'),
    ('无人运输车', '自主与远程采矿、工会未被边缘化，非气井矿业至少30级'),
    ('矿井氡气', '核反应堆、铀矿至少10级，无工人保护法、监管机构法或禁铀法'),
    ('矿工与环保法规', '特定环保或采矿法生效，排除联合国强制立法，有至少40级非气井矿业，部分选项作用于至少20级矿区'),
    ('废钢回收', '重型机械，铁价至少高于基价20%，钢厂至少20级'),
    ('神圣山地', '非气井矿业至少20级，所在州是低于最高接纳水平的非主流文化故土，未禁高污染采矿'),
    ('井口碳排放', '碳捕集封存、全球变暖第二阶段、位列排放名单、油井至少20级'),
    ('矿业顾问', '本国为开采领域专利领跑者')
]

def check(ok, why):
    if not ok:
        raise ValueError(why)

def blocks(text):
    """Top-level scoped objects. Keep comment and blank lines in line-number offsets."""
    raw = text.splitlines()
    start = None
    for i, line in enumerate(raw, 1):
        pure = line.partition('#')[0]
        if start is None:
            m = re.match(r'^\s*([\w:.]+)\s*=\s*\{', pure)
            if not m:
                continue
            key = m[1].split(':')[-1]
            start = i
            depth = 0
        depth += pure.count('{') - pure.count('}')
        if depth == 0:
            yield key, start, [(n,raw[n-1].partition('#')[0]) for n in range(start,i+1)]
            start = None
    check(start is None, f'未闭合区块 {start}')

def full(b):
    return '\n'.join(l for _,l in b)

def line_of(b, s):
    return next(i for i,l in b if s in l)

def group(text, pattern):
    return re.search(pattern, text)[1]

def main(root:Path, out:Path):
    def read(name):
        return (root/name).read_text('utf-8-sig')
    catalog=[]
    def table(name, keys, rows, about):
        keys=keys.split()
        rows=list(rows)
        check(all(len(r)==len(keys) for r in rows),name+' 字段数不同')
        catalog.append((name,len(rows),about))
        with (out/(name+'.csv')).open('w', encoding='utf-8-sig', newline='') as f:
            writer=csv.writer(f)
            writer.writerow(keys)
            writer.writerows(rows)
    out.mkdir(parents=True, exist_ok=True)
    states={}
    for n,l in enumerate(read(S).splitlines(),1):
        if l.startswith('['):
            f=group(l,r'\[(.+?)\]')
            region=ZONE[-1 if f.startswith('99') else int(f[:2])]
        m=re.fullmatch(r'(STATE_\w+)\s*=\s*(\d+)',l)
        if m:
            states[m[1]]=(int(m[2]),region,f,n)
    check(len(set(v[0] for v in states.values()))==len(states)==782,'州号基准版本变化，请核对')
    def loc(s):
        return (s,*states[s][:2])
    table('州号对照','州ID 州号 资料分区 原版文件名 来源文件 来源行',
          [(s,*v[:3],S,v[3]) for s,v in states.items()],'作者随附州表的原版数字 ID 与键名。分区来自文件名，含海域。')
    source=read(Q)
    lines=source.splitlines()
    quota={k:(i,b) for k,i,b in blocks(source)}
    trigger={}
    announce=[]
    indices={}
    for key,(ln,b) in quota.items():
        if key!='ztr_quota_start' and not key.startswith('ztr_quota_tech_'):
            continue
        tech=key.removeprefix('ztr_quota_tech_') if key!='ztr_quota_start' else ''
        matches=re.findall(r'\bid\s*=\s*(ztr_extraction\.\d+)',full(b))
        evt=matches[0] if matches else ''
        cases=[(i,m[1]) for i,l in b if (m:=re.search(r'state_region\s*=\s*s:(STATE_\w+)',l))]
        if evt:
            for i,st in cases or [(line_of(b,evt),None)]:
                announce.append((evt,tech,'拥有所列任一州的玩家' if st else '所有玩家',*(loc(st) if st else ('','','')),Q,i))
        if tech:
            check(tech in TECH,'未知科技 '+tech)
            check(key+' = yes' in full(quota['ztr_quota_start'][1]) and key+' = yes' in full(quota['ztr_quota_check_technologies'][1]), key+' 未接入')
            indices[tech]=(ln,evt)
        for i,l in b:
            m=re.match(r'\s*(ztr_quota_(?!tech_)\w+_\d+)\s*=\s*yes',l)
            if m:
                check(m[1] not in trigger,'阶段重复 '+m[1])
                trigger[m[1]]=(tech,i,evt)
    by_stage=[];changes=[];traits=[];water=[];ticks=Counter()
    added=Counter();base=Counter()
    for k,(ln,b) in quota.items():
        if not re.fullmatch(r'ztr_quota_\w+_\d+',k):
            continue
        tech,button,evt=trigger[k]
        qinfo=re.fullmatch(r'# (\w+) (\d+)% \(([^)]+)\): \+(\d+) levels in (\d+) states',lines[ln-2])
        check(qinfo and qinfo[3]==(tech or 'game start'),k+' 注释与脚本不符')
        var=k+'_var'
        check('set_global_variable = '+var in full(b) and 'has_global_variable = '+var in full(b),k+' 一次性标记变化')
        prev=re.findall(r'\b(ztr_quota_\w+_\d+)\s*=\s*yes',full(b))
        seen=set();tot=0;bs=set()
        for i,l in b:
            m=re.search(r's:(STATE_\w+)\s*=\s*\{\s*change_resource_potential\s*=\s*\{\s*type\s*=\s*(\w+)\s+amount\s*=\s*(\d+)',l)
            if m:
                st,bd,x=m[1],m[2],int(m[3])
                check(st not in seen and x>0,k+' 州级重复或负变动')
                seen.add(st);bs.add(bd);tot+=x
                ticks[st,qinfo[1]]+=x
                added[st,bd]+=x
                if not tech:
                    base[st,bd]+=x
                changes.append((*loc(st),bd,*MINES[bd],k,tech or '开局',x,ticks[st,qinfo[1]],Q,i))
            m=re.search(r's:(STATE_\w+)\s*=\s*\{.*?add_state_trait\s*=\s*(\w+)',l)
            if m:
                traits.append((*loc(m[1]),m[2],k,Q,i,i))
        check(len(seen)==int(qinfo[5]) and tot==int(qinfo[4]) and len(bs)==1, k+' 数量校验失败')
        bd=bs.pop()
        by_stage.append((k,qinfo[1],int(qinfo[2]),bd,*MINES[bd],tech,TECH.get(tech,'无条件开局'),
                         '|'.join(prev),var,evt,len(seen),tot,Q,ln,button))
    check(len(by_stage)==len(trigger)==42 and len(changes)==source.count('change_resource_potential')==5700,'矿产表未完整覆盖')
    check(len(traits)==source.count('add_state_trait'),'未捕获全部矿藏特质')
    table('矿藏阶段','阶段ID 资源批次 注释目标百分数 建筑ID 资源 主商品ID 触发科技ID 触发条件简名 自动补齐前段ID 全局去重变量 公告ID 州数 新增潜力 来源文件 阶段行 调用行',
          by_stage,'查全球首研科技和补齐关系。百分数来自作者注释，实际增量逐州求和。')
    table('州矿藏增量','州ID 州号 资料分区 建筑ID 资源 主商品ID 阶段ID 直接触发 新增潜力 本批次截至该段累计增量 来源文件 来源行',
          changes,'一条州级矿藏潜力增量一行。累计列仅限同批次，跨批次须加总新增列。')
    table('资源公告受众','公告ID 科技ID 通知对象 州ID 州号 资料分区 来源文件 来源行',
          announce,'选择公告收件人的州条件，空州表示通知所有玩家。不可当作潜力发放条件。')
    by_water={}
    for path in (W,V):
        for key,ln,b in blocks(read(path)):
            ids=[(i,m[1]) for i,l in b if (m:=re.search(r'this\s*=\s*s:(STATE_\w+)',l))]
            trait=re.search(r'add_state_trait\s*=\s*(\w+)',full(b))
            for i,st in ids:
                if trait:
                    traits.append((*loc(st),trait[1],key,path,i,line_of(b,'add_state_trait =')))
                if 'water_deposits' in key:
                    name=WATER[group(key,r'add_(\w+)_water_deposits')]
                    potential=int(group(full(b),r'amount\s*=\s*(\d+)'))
                    check(st not in by_water, '供水区重叠 '+st)
                    by_water[st]=potential
                    water.append((*loc(st),name,'building_water_plant',potential,trait[1] if trait else '',key,path,i,line_of(b,'amount =')))
    land={s for s,v in states.items() if v[1]!='海域'}
    check(set(by_water)==land,'陆地供水区缺失')
    table('州水资源','州ID 州号 资料分区 水区 建筑ID 新增潜力 同时赋予的州特质 效果ID 来源文件 列表行 数值行',water,
          '按脚本提取的供水潜力。水电资源区另获州特质，水厂潜力不能直接当作水电站上限。')
    table('开局与阶段州特质','州ID 州号 资料分区 州特质ID 效果或阶段ID 来源文件 列表行 赋值行',traits,
          '逐州落地的火山、风土、水电和矿脉特质。事件赋予的特质见其他资源变化。')
    return finish(root,out,read,table,catalog,states,loc,land,added,base,by_water,by_stage,traits,water,indices)

def finish(root,out,read,table,catalog,states,loc,land,added,base,by_water,by_stage,traits,water,indices):
    # Each row covers one land region, including regions with only a water allocation.
    counts=Counter({k:sum(v for (s,b),v in added.items() if b==k) for k in MINES})
    starts=Counter({k:sum(v for (s,b),v in base.items() if b==k) for k in MINES})
    check(set(s for s,b in added)<=land,'矿藏配额误入海域')
    water_tot=sum(by_water.values())
    table('州增量横表','州ID 州号 资料分区 水厂开局 铜矿开局 普通矿石开局 '+' '.join(x[0]+'全阶段' for x in MINES.values()),
          [(*loc(s),by_water[s],base[s,'building_copper_mine'],base[s,'building_commonores_mine'],*[added[s,b] for b in MINES])
           for s in states if s in land],'每个陆地州一行。全阶段含开局，跨批次去重后加总。0 仅指本表无增量。')

    modifiers=[];tech_caps=[]
    for p in sorted((root/'common/state_traits').glob('*.txt')):
        rel=p.relative_to(root).as_posix();t=read(rel)
        for trait,ln,b in blocks(t):
            mode='注入' if 'INJECT:' in t.splitlines()[ln-1] else '定义'
            for i,l in b:
                m=re.search(r'(\w+)\s*=\s*(-?[\d.]+)',l)
                if m:
                    modifiers.append((trait,mode,m[1],m[2],rel,i))
    for p in sorted((root/'common/technology/technologies').glob('*.txt')):
        rel=p.relative_to(root).as_posix()
        for tech,ln,b in blocks(read(rel)):
            for i,l in b:
                m=re.search(r'(state_building_hydroelectric_power_plant_max_level_add)\s*=\s*([\d.]+)',l)
                if m:
                    tech_caps.append((tech,m[1],m[2],rel,i))
    table('州特质修正','州特质ID 定义方式 修正键 数值 来源文件 来源行',modifiers,
          '原始倍率，如 0.1 代表加 10%。注入项需联查原版州所含特质，不能推定每个州具有该特质。')
    table('水电科技上限','科技ID 修正键 上限加值 来源文件 来源行',tech_caps,
          '水电站最大等级相关科技修正，独立于水厂潜力。')
    history=[]
    for p in sorted((root/'common/history/buildings').glob('*.txt')):
        rel=p.relative_to(root).as_posix()
        text=read(rel)
        stat=country=None
        for i,l in enumerate(text.splitlines(),1):
            s=re.search(r's:(STATE_\w+)\s*=\s*\{',l.partition('#')[0])
            if s:
                stat=s[1]
            c=re.search(r'region_state:(\w+)\s*=\s*\{',l.partition('#')[0])
            if c:
                country=c[1]
            b=re.search(r'^\s*building\s*=\s*(\w+)',l)
            if not b or b[1] not in MINES:continue
            t=full(next(blocks('create_building = {\n'+'\n'.join(text.splitlines()[i-1:])))[2])
            history.append((*loc(stat),country,b[1],MINES[b[1]][0],sum(int(x) for x in re.findall(r'\blevels?\s*=\s*(\d+)',t)),
                            '|'.join(re.findall(r'\bpm_\w+',t)),rel,i))
    table('开局矿场建设','州ID 州号 资料分区 地区所属国 建筑ID 资源 级数 启用生产方式 来源文件 来源行',history,
          '模组历史文件中额外建成的矿场，与新增资源潜力分列。多项生产方式用竖线分隔。')

    # Capture every variable resource mutation in this revision, including event option dependency.
    detail={
     (EX,19):('ztr_extraction_story.1.a','深部矿脉选中的铁矿州','潜力','building_iron_mine',10,''),
     (EX,28):('ztr_extraction_story.1.a','深部矿脉选中的铜矿州','潜力','building_copper_mine',10,''),
     (EX,37):('ztr_extraction_story.1.a','深部矿脉选中的普通矿州','潜力','building_commonores_mine',10,''),
     (EX,46):('ztr_extraction_story.1.a','深部矿脉选中的硫矿州','潜力','building_sulfur_mine',10,''),
     (EX,54):('ztr_extraction_story.9.a|b','所选石油特许区','强制发现','building_oil_rig','',''),
     (EX,56):('ztr_extraction_story.9.a|b','所选石油特许区，另请求建立5级油井，产权依选项而定','潜力','building_oil_rig',5,''),
     (EV,255):('ztr_extraction_story.3.a','开发走廊所在州','耕地','arable_land',10,''),
     (EV,641):('ztr_extraction_story.7.a','迁镇所在地','州特质','state_trait_ztr_cleared_seam','',''),
     (EV,746):('ztr_extraction_story.8.c','特大干旱矿区，需海水淡化与圈地。并建或扩水厂1级','潜力','building_water_plant',1,''),
     (ME,668):('ztr_middle_east.6.a','历史内容开启及移民事件成立','耕地','arable_land',2,'STATE_PALESTINE'),
     (FARM,72):('ztr_arable_land.1','人口与失业等条件达标，原有耕地的 1/25，按州历史计数限制','耕地','arable_land','ztr_arable_land_to_four_percent',''),
     (FARM,157):('ztr_arable_land.2','中美洲、南美洲、大洋洲、非洲、东南亚，原有耕地的 1/3','耕地','arable_land','ztr_arable_land_to_add_thirtythree_percent',''),
     (FARM,169):('ztr_arable_land.2','北美洲、印度、东亚、中东，原有耕地的 1/5','耕地','arable_land','ztr_arable_land_to_add_twenty_percent',''),
     (FARM,173):('ztr_arable_land.2','其他地区，原有耕地的 1/10','耕地','arable_land','ztr_arable_land_to_add_ten_percent',''),
    }
    edits={}
    for folder in ('common','events'):
        for p in (root/folder).rglob('*.txt'):
            rel=p.relative_to(root).as_posix()
            if rel in (Q,W,V): continue
            for i,l in enumerate(read(rel).splitlines(),1):
                if re.search(r'\b(add_arable_land|add_state_trait|force_resource_discovery|change_resource_potential)\s*=', l.partition('#')[0]):
                    edits[rel,i]=l
    check(set(edits)==set(detail),'事件增量位置变更，请重新检查 '+str(set(edits)^set(detail)))
    others=[]
    for (p,i),(event,why,kind,target,value,s) in detail.items():
        check(str(value) in edits[p,i] and (target=='arable_land' or target in edits[p,i]),'数值发生变更 '+str((p,i)))
        ref=''
        if p==FARM:
            ref=FARMS+'#L'+str(next(j for j,l in enumerate(read(FARMS).splitlines(),1) if l.startswith(value+' =')))
        others.append((event,*(loc(s) if s else ('','','')),kind,target,value,why,ref,p,i))
    table('其他资源变化','事件或选项 州ID 州号 资料分区 变化项 对象ID 新增值或计算键 对象和条件 计算来源 来源文件 来源行',others,
          '矿业故事、开垦和移民事件的潜力变化、耕地、强制发现和特质。空州表示事件结算时选址。')
    triggers={k:i for k,i,b in blocks(read(EVT))}
    events=[]
    for key,ln,b in blocks(read(EV)):
        if not key.startswith('ztr_extraction_story.'):continue
        num=int(key.split('.')[-1])
        name,cond=STORIES[num-1]
        trigger='ztr_ex_water_state' if num==8 else group(full(b),r'(ztr_ex_\w+_possible)\s*=\s*yes')
        source={1:'国家年度独立判定',8:'收成条件启动后1天',15:'指定法律生效后1天'}.get(num,'国家年度共享抽选')
        opts=re.findall(r'\bname\s*=\s*(ztr_extraction_story\.\d+\.\w+)\b',full(b))
        cooldown={1:'独立40年',15:'独立10年',3:'共享5年及独立20年'}.get(num,'共享5年')
        events.append((key,name,source,cooldown,trigger,cond,'|'.join(opts),EV,ln,EVT,triggers[trigger],ON,
                       next(i for i,l in enumerate(read(ON).splitlines(),1) if re.search(re.escape(key)+r'\b',l))))
    check(len(events)==19,'矿业故事事件数变化')
    table('矿业故事触发','事件ID 中文主题 入口 冷却 触发键 条件摘要 选项ID 事件文件 事件行 触发文件 触发行 入口文件 入口行',events,
          '矿业故事事件、候选资格、冷却、选项和入口。摘要不替代完整条件，事件文案未收录。')

    # Emit a readable index and check that each table survives a real UTF-8 CSV round trip.
    for name,n,about in catalog:
        with (out/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
            header,*rows=csv.reader(f)
            check(len(rows)==n and all(len(r)==len(header) for r in rows),name+' CSV 回读失败')
    summary='\n'.join(f'| [{name}]({name}.csv) | {n:,} | {about} |' for name,n,about in catalog)
    totals='\n'.join(f'| {MINES[bd][0]} | `{bd}` | {starts[bd]:,} | {v:,} | {sum(k==bd for _,k in added)} |' for bd,v in counts.items())
    water_total=Counter(t[3] for t in water)
    water_rows='\n'.join(f'| {k} | {n} | {next(t[5] for t in water if t[3]==k)} |' for k,n in water_total.items())
    example='STATE_WESTERN_AUSTRALIA'
    iron=added[example,'building_iron_mine']
    report=f"""# Tech & Res 的资源分布和动态变化

依据 [Tech & Res 主分支快照 f199c8f](https://github.com/mattia2110/tech-and-res/tree/f199c8f8fcd76e4fc6fd1de43528949a33ab1197)。作者元数据标 1.7.4，更新日志顶部写 1.8.0 及适配游戏 1.15.3。这里以提交实际脚本为准。中文主题与资源简名为便于检索的编者释义，关联时使用原始 ID。

## 快速检索

查一个州，先看 [州增量横表](州增量横表.csv)。查某次突破影响哪些州，从 [矿藏阶段](矿藏阶段.csv) 取阶段 ID，再筛选 [州矿藏增量](州矿藏增量.csv)。例如 `{example}` 的铁矿在全部阶段合计增加 {iron} 级潜力，包含两轮各 100 级的集中增量。要算游戏内潜力还要叠加原版州基数和实际触发的事件。

| 数据表 | 记录 | 用途 |
|---|---:|---|
{summary}

## 矿藏与油气

| 资源 | 建筑键 | 无条件开局增量 | 全阶段累计增量 | 涉及州数 |
|---|---|---:|---:|---:|
{totals}

表中单位是相关建筑可开发潜力的级数。开局列只计无条件分配。全阶段列含开局和所有补充分配，未计随机事件。两列不能相加，也不能直接换算成商品产量、实际建筑等级或当前存量。通过生产方式、雇用、投入可得性和吞吐修正才能推算实际商品供给。

1. `common/history/global/ztr_global.txt` 第 3 行调用初始化。水和州特质分配后，`{Q}` 从第 7 行开始为铜和普通矿石设初始配额，再对开局已有的科技补发增量。
2. `common/on_actions/ztr_on_actions.txt` 第 686–689、736–743 行在获得科技时检查已初始化标记。全球任何国家首次满足指定科技都可能向多州发放增量。每段有全局去重变量，部分高阶会先执行遗漏的低阶。阶段编号 0 也可能由后期科技触发，不能把全部 0 段当作开局。
3. 公告接收条件只决定玩家能否看到消息。部分州在某段仅获得特质，未新增潜力。油田分批、页岩气和集中矿带是独立批次。横表按建筑加总各次实际增量，未再套一次百分比。
4. 各国能否开采还取决于自身科技、法案和选址。铝土矿和铀矿等有特别的法律约束。开局矿场建设来自模组历史文件，须与原版开局建筑另行合并。

## 水、地形与耕地

| 供水类别 | 州数 | 每州水厂潜力增量 |
|---|---:|---:|
{water_rows}

供水脚本覆盖全部 {len(land)} 个陆地州，共增加 {water_tot:,} 级水厂潜力。水电区另获特质 `state_trait_hydroelectric_water_deposits`，水电站需发电科技并受最大等级约束。火山标记为地热厂提供选址条件。可再生电站修正由原有地形特质注入，需联查原版地形。依据为 `common/buildings/ztr_energy_buildings.txt` 第 2–27、135–156 行和 `common/state_traits`。

耕地开垦按国家年度脉冲触发。第一类需要改良肥料、人均 GDP 低于 7、国家等级至少 minor_power，人口转型阶段 1、2、3 各自要求识字率低于 60%、50%、30%。符合条件的州人口超过 50 万、失业率高于 7%，且历史计数不存在或小于 16，按现有耕地的 1/25 计算。第二类需要绿色革命和人均 GDP 高于 2，仅覆盖尚未获该奖励的已整合州。地区倍率互斥，按同一事件中的条件顺序判定。运算取整由游戏决定。依据为 `{FARM}` 及 `{FARMS}` 第 58–76 行。

## 矿业事件

`{ON}` 配置两个年度事件池，二者的 `chance_to_happen` 都为 10。共享抽选池内各项权重同为 100，仍受候选条件、一次性标记和冷却限制。干旱用水与环保立法有独立入口。深矿事件成功时只增加所选矿种的潜力，石油特许权的两个选项共用发现与潜力调整逻辑。不能将多选项效果同时加到所有州。

## 自检和复跑

- 核验 {len(states)} 个唯一州号，含 {len(states)-len(land)} 个海域。全部水区互斥且覆盖所有陆地州。
- 逐条检查 {len(indices)} 项全球首研科技、{len(by_stage)} 个配额阶段和 {sum(1 for i in read(Q).splitlines() if 'change_resource_potential' in i):,} 条潜力增量。每阶段的州数和增量和均与作者注释相符，增量合计 {sum(counts.values()):,} 级。跨机制共提取 {len(traits)} 条批量州特质赋值。
- 反查其余脚本中的潜力、强制发现、耕地和赋予州特质命令，并对各 CSV 重新读取，核对表头、列数和数据行数。未经游戏实机加载。
- 在项目根目录执行 `python design/90-工具/resource_detail.py "模组目录" "design/06-专项表/资源变化"`。脚本针对上述提交，涉及事件文本位置、结构等发生变化会提示重新审校。行号从 1 起，路径均相对作者仓库。
"""
    (out/'README.md').write_text(report,encoding='utf-8')
    print('CSV',[(n,t) for n,t,_ in catalog])
    print('所有矿产增量',sum(counts.values()),'供水潜力',water_tot,'开局矿产',sum(starts.values()))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mod_root',type=Path)
    parser.add_argument('out',type=Path)
    args=parser.parse_args()
    main(args.mod_root,args.out)
