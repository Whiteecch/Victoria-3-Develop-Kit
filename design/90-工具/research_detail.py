"""Read Tech & Res sector, focus, Research Center and agreement relations from an external mod root."""
from pathlib import Path
import argparse, csv, re, collections
from resource_detail import blocks, full, line_of, check

E='common/scripted_effects/ztr_patent_effects.txt'
T='common/scripted_triggers/ztr_patent_triggers.txt'
V='common/script_values/ztr_patent_values.txt'
A='common/scripted_effects/ztr_ra_shared_research_effects.txt'
F='events/ztr_patent_events.txt'
M='common/static_modifiers/ztr_patent_modifiers.txt'
B='common/scripted_buttons/ztr_research_center_buttons.txt'
J='common/journal_entries/ztr_je_technology.txt'
H='common/journal_entries/ztr_je_atomic.txt'
R='common/script_values/ztr_research_values.txt'
SC='农业与生物 化工 冶金 资源开采 电气 制造 机械 军工 航空航天 医药 消费电子 先进电子 通信 数字技术'.split()
FC='均衡 军工复合体 太空竞赛 重工业 绿色革命 消费社会 信息社会 电气化 福特制 公共卫生 半导体工业 自给自足'.split()

def main(src,out):
    out.mkdir(parents=True,exist_ok=True)
    def read(p):return (src/p).read_text('utf-8-sig')
    def objects(p):return {k:(i,b) for k,i,b in blocks(read(p))}
    index=[]
    def write(name,head,rows,meaning):
        check(all(len(r)==len(head.split()) for r in rows),name)
        file=out/(name+'.csv')
        with file.open('w',encoding='utf-8-sig',newline='') as f:
            c=csv.writer(f);c.writerow(head.split());c.writerows(rows)
        with file.open(encoding='utf-8-sig',newline='') as f:
            check(len(list(csv.reader(f)))==len(rows)+1,name)
        index.append((name,len(rows),meaning))
    effects,vals,triggers,mods=map(objects,[E,V,T,M])
    sectors={int(i):s for i,s in re.findall(r'var:ztr_patent_active_1 = (\d+)\s+has_variable = ztr_patent_bonus_(\w+)',full(vals['ztr_patent_slot_bonus_1'][1]))}
    check(set(sectors)==set(range(1,15)),'部门序号变化')
    sn={v:SC[k-1] for k,v in sectors.items()}
    def sector(s):return (s,sn[s])
    def capture(pattern,text):return re.findall(pattern,text)
    tech={};link=[];patents={};ra={};triggers_by={}
    for i,l in enumerate(read(A).splitlines(),1):
        for t in capture(r'is_researching_technology = ([\w.-]+)',l):ra[t]=i
    ab=effects['ztr_patent_set_active_sectors'][1]
    for j,(i,l) in enumerate(ab):
        ts=capture(r'is_researching_technology = ([\w.-]+)',l)
        if not ts:continue
        ids=capture(r'ztr_patent_active_[12] value = (\d+)',full(ab[j+1:j+3]))
        for t in ts:
            check(t not in tech,t)
            tech[t]=tuple(sectors[int(k)] for k in ids)
            check(1<=len(tech[t])<=2,t)
            triggers_by[t]=i
    for k,(ln,b) in vals.items():
        if not k.startswith('ztr_patent_ai_tech_'):continue
        t=k.removeprefix('ztr_patent_ai_tech_')
        patents[t]=(ln,tuple(capture(r'add = var:ztr_patent_pos_(\w+)',full(b))))
    for t,sc in sorted(tech.items()):
        for j,s in enumerate(sc):
            link.append((t,*sector(s),j+1,1/len(sc),E,triggers_by[t],V if t in patents else '',patents.get(t,('',()))[0]))
    check({k:set(v) for k,v in tech.items()}=={k:set(v[1]) for k,v in patents.items()},'AI权重与研究选择部门不一致')
    write('科技与专利部门','科技ID 部门ID 部门 序号 权重 来源文件 触发行 AI计算文件 AI计算行',link,'每个科技对应一个或两个部门，按原始顺序给出等权比例。')
    ties=[(t,'|'.join(tech.get(t,())),A if t in ra else '',ra.get(t,''),E if t in tech else '',triggers_by.get(t,'')) for t in sorted(set(ra)|set(tech))]
    write('协定科技范围','科技ID 专利部门ID 共享判定文件 共享判定行 专利判定文件 专利判定行',ties,'共享清单与专利清单的并集，空值表示脚本没有对应条目。')
    companies=[];build=[];weights={}
    for s in sectors.values():
        for i,l in triggers['ztr_patent_company_in_'+s][1]:
            for comp in capture(r'is_company_type = company_type:([\w.-]+)',l):
                companies.append((*sector(s),comp,T,i))
    b=effects['ztr_patent_scan_country'][1];pm=[];bd=None;negative=False
    for i,l in b:
        if m:=re.search(r'is_building_type = ([\w.-]+)',l):
            bd=m[1];pm=[];negative=False
        if 'has_active_production_method =' in l: pm=capture(r'has_active_production_method = ([\w.-]+)',l)
        if pm and 'else =' in l:negative=True
        if 'ztr_patent_occupied_levels' in l:
            s=re.search(r'name = ztr_patent_base_(\w+)',l)[1]
            factor=(capture(r'multiply = ([\d.]+)',l) or ['1'])[0]
            build.append((*sector(s),bd,'未启用任一' if negative else ('至少启用一个' if pm else '不限'),'|'.join(pm),factor,E,i))
    check(len(companies)==read(T).count('is_company_type =') and len(build)==full(b).count('ztr_patent_occupied_levels'),'企业或建筑映射未全部提取')
    write('公司与专利部门','部门ID 部门 公司ID 来源文件 来源行',companies,'按公司类型匹配。一个公司可能进入多个部门。')
    write('建筑与专利部门','部门ID 部门 建筑ID 生产方式条件 生产方式ID 有效等级乘数 来源文件 来源行',build,'仅统计已整合州。带条件的路径互斥，竖线表示多个候选。')
    for i,l in effects['ztr_patent_finalize_country'][1]:
        if m:=re.search(r'name = ztr_patent_raw_(\w+)',l):s=m[1]
        if m:=re.fullmatch(r'\s*multiply = ([\d.]+)\s*',l):weights[s]=(m[1],i)
    stats=[(n,*sector(s),weights[s][0],len({r[2] for r in build if r[0]==s}),sum(r[0]==s for r in companies),sum(r[1]==s for r in link),E,weights[s][1]) for n,s in sectors.items()]
    write('部门总表','序号 部门ID 部门 原始专利系数 建筑种类数 公司数 关联科技数 来源文件 系数行',stats,'按原始内部编号排列。跨部门关系会分别计入各部门。')
    fr=[];focus=[]
    opts=read(F).splitlines()
    for k,(ln,b) in effects.items():
        if not k.startswith('ztr_patent_set_focus_'):continue
        key=k.removeprefix('ztr_patent_set_focus_')
        no=int((capture(r'ztr_patent_focus value = (\d+)',full(b)) or [0])[0])
        i=next(i for i,l in enumerate(opts,1) if k+' = yes' in l)
        needs='|'.join(capture(r'has_technology_researched = (\w+)',opts[i-3]))
        m=mods.get('ztr_patent_focus_'+key,('',[]))
        appr='|'.join(g+'+'+a for g,a in capture(r'interest_group_(ig_\w+)_approval_add = (\d+)',full(m[1])))
        focus.append((no,key,FC[no],needs,capture(r'ztr_patent_focus_lock years = (\d+)',full(b))[0],appr,F,i,E,ln,M if appr else '',m[0]))
        for s in sectors.values():
            x=vals['ztr_patent_focus_mult_'+s][1]
            j=next(j for j,(line,l) in enumerate(x) if ('var:ztr_patent_focus = '+str(no)+' }') in l)+1 if no else 1
            val=capture(r'value = ([\d.]+)',x[j][1])[0]
            fr.append((no,key,FC[no],*sector(s),val,V,x[j][0]))
    check(len(fr)==168 and len(focus)==12,'研究重心数变化')
    write('研究重心','编号 重心ID 重心 额外科技ID 锁定年数 利益集团支持度 事件文件 选项行 效果文件 效果行 修正文件 修正行',focus,'均衡加十一项研究重心。切换需要已建研究中心并通过锁定检查。')
    write('重心部门倍率','编号 重心ID 重心 部门ID 部门 部门倍率 来源文件 来源行',fr,'直接取自脚本值中的各分支，均衡取默认值。')
    params=[]
    for i,l in enumerate(read(V).splitlines(),1):
        if m:=re.fullmatch(r'(ztr_patent_\w+)\s*=\s*([\d.]+)',l.strip()):params.append((*m.groups(),V,i))
    write('专利常数','参数ID 数值 来源文件 来源行',params,'脚本值中的标量定义，是否生效须联查计算路径。')
    deltas=[]
    for pattern in ['laws','technology/technologies','production_methods','static_modifiers']:
        for f in sorted((src/'common'/pattern).glob('*.txt')):
            path=f.relative_to(src).as_posix()
            for k,ln,b in blocks(read(path)):
                for i,l in b:
                    for mk,v in capture(r'(country_ztr_(?:patent\w*|research_agreements)_mult)\s*=\s*([-\d.]+)',l):
                        deltas.append((pattern,k,mk,v,path,i))
    write('专利和协定修正来源','来源类型 ID 修正键 数值 来源文件 来源行',deltas,'法律、生产方式、科技和状态修正。数值保留基础倍率，机构按实际等级结算。')
    journal={k:(p,i) for p in [J,H] for k,i,b in blocks(read(p))}
    stage=[];stageweights=[]
    projects=['atomic','thermo','fusion','reactor','grid','modern_grid']
    titles=['原子能军用计划','热核计划','聚变反应堆','核电计划','全国电网','电网现代化']
    for k,(ln,b) in objects(B).items():
        if 'abandon' in k:continue
        j=len(stage);tag=projects[j]
        first=full(b).split('effect = {')[0]
        je=capture(r'type = (je_\w+)',full(b))[0]
        check('ztr_rc_can_start_stage = yes' in first,k)
        stage.append((tag,titles[j],k,je,'|'.join(capture(r'has_technology_researched = (\w+)',first)),B,ln,*journal[je]))
        if 'ztr_programme_score_'+tag in vals:
            pace=capture(r'multiply = (\d+)',full(vals['ztr_programme_pace_'+tag][1]))[0]
            partial=0
            for i,l in vals['ztr_programme_score_'+tag][1]:
                for s,w in capture(r'value = var:ztr_patent_pos_(\w+) multiply = ([\d.]+)',l):
                    stageweights.append((tag,titles[j],*sector(s),w,pace,V,i))
                    partial+=float(w)
            check(abs(partial-1)<1e-6,'权重不为 1 '+tag)
    check(len(stage)==6,'项目数量有变')
    write('研究中心项目','项目ID 项目 启动按钮 日志ID 可见及可启动所涉科技ID 按钮文件 按钮行 日志文件 日志行',stage,'分列启动按钮和实际日志。所列科技不替代法律、制度、政治地位等其他条件。')
    write('研究项目部门权重','项目ID 项目 部门ID 部门 权重 基础速度系数 来源文件 来源行',stageweights,'四项专利加权的研究项目按部门相对位置计分。两个电网项目单独计算。')
    summary='\n'.join(f'| [{k}]({k}.csv) | {n} | {memo} |' for k,n,memo in index)
    tab='\n'.join('| '+' | '.join(str(x) for x in [no,cn,factor,nb,nc,nt])+' |' for no,s,cn,factor,nb,nc,nt,p,i in stats)
    lines=f"""# Tech & Res 的专利与科研

数据来自 [Tech & Res 的 f199c8f 提交](https://github.com/mattia2110/tech-and-res/tree/f199c8f8fcd76e4fc6fd1de43528949a33ab1197)。以脚本键为准，中文主题为检索用工作名。所有行号从 1 开始。以下内容只覆盖模组既有机制。

## 关联表

| 数据表 | 行数 | 使用方式 |
|---|---:|---|
{summary}

## 14 个部门如何参与研究

全表覆盖 **{len(tech)} 项专利关联科技**，其中 {sum(len(x)==2 for x in tech.values())} 项对应两个部门。核对了 {len(set(r[2] for r in companies))} 家公司类型、{len(set(r[2] for r in build))} 种建筑。部门是加成来源，不等同于原版科技分类。例：`satellites` 同时映射航空航天、先进电子。电信建筑采用卫星通信时，通信和航空航天各取一半有效等级，其他生产方式只进入通信。

| 编号 | 部门 | 产业系数 | 建筑种类 | 公司类型 | 科技 |
|---:|---|---:|---:|---:|---:|
{tab}

1. 全球年度脉冲选择 GDP 最高的国家，延迟 180 日触发 `ztr_patent.1`。除分权国家外均纳入年度计算。研究重心切换也会触发重算。见 `common/on_actions/ztr_patent_on_actions.txt`、`{F}` 和 `{E}` 第 2292 行起。
2. 只统计已整合州的所列建筑，先以建筑等级乘就业率，再乘表中系数。医疗还加上卫生机构等级 × 识字人口百万数 × 0.2。企业按类型匹配，繁荣企业计两次。参见 `{E}` 第 5–596 行及 `{V}` 第 1–219 行。
3. 原始专利量按部门基数、相对该部门最大基数的加成（至多 50%）、公司加成（每份 5%）、产业系数、识字率、全国及部门修正、重心倍率和 0.05 缩放系数连乘。没有研究中心还要乘 0.9。部门在本国专利中的占比除以其全球占比，限制在 0.25 到 2，作为比较优势系数，乘原始数后取整。特殊战争条件仅调整军工部门。学术专利单列在地图、日志等展示总数中。
4. 本国专利与部门第一名之比经分段线性函数近似 0.75 次幂，乘 50 得位置分。部门奖励取“自身专利量加位置分”与“位置分四倍”中的较低值。一次当前研究可引用一或两个部门，后者取平均再取整。游戏规则 `no_ztr_patent_research_bonus` 可关闭此奖励。研究中心日志对每周创新力和上限同时加该值。该机制没有增加可同时研究的科技数。检查 `{V}` 第 960、1241、1289、1949 行起，`{E}` 第 1030、1275、1310、1885 行起及 `{M}` 第 4–8 行。

## 研究中心和项目

`common/decisions/ztr_unique_buildings_decision.txt` 的建造决议要求现代物理学，且未建中心、无既有筹备进程，排除革命、分离政权。行政力产出门槛按列强及以上、主要国家及以上、其他分别严格大于 1000、600、300。候选州须已整合且未分割，城市中心至少 15 级，有大学或所属国为 UNESCO 成员。组织标志、旧存档兼容与失去建筑后在首都恢复的逻辑见 `common/scripted_triggers/ztr_main_triggers.txt` 第 72–166 行、`common/scripted_effects/ztr_technology_scripts.txt`。

研究重心提供均衡和 11 种偏向，每次切换锁定 10 年。六个研究中心项目由 `ztr_rc_stage_in_progress` 互斥，放弃项目后须等两年。常规在研科技与这些项目分别计算。四个加权项目按部门位置分加权求和，乘对应基础速度系数再除以 50，基础进度至少为 1，另有条件修正。电网改造与现代化按各自日志处理。见 `{J}`、`{H}`、`{B}` 和 `{V}` 第 2372–2934 行。

## 科研协定及许可

`ztr_research_agreement` 为双边条款，解锁科技是 `international_organizations`。双方须有研究中心，提议时关系至少为 cordial、双方有空位、未触发拒绝限制、非外交博弈敌对方，条款另有维持条件。小国及以下、主要国家、列强、超级大国的名额分别为 2、3、5、8，UNESCO 成员加 2。条款成本字段为 100，双方各自每周另付本国年 GDP × 0.0005 ÷ 52 × 协定数。参见 `common/treaty_articles/ztr_research_agreement.txt`、`common/scripted_triggers/ztr_research_agreement_triggers.txt`、`{R}` 第 56–284 行。

- 同级伙伴基准 4 分，更高每级加 2，更低每级减 1 且至少 1 分。伙伴领先科技数除以 15 后限于 0 到 8，玩家和工业扩张策略 AI 可计入。合计乘关系系数，关系值限制到 0 至 100 后乘 0.0075 并加 0.25。
- 传播分原始合计上限为 25 加每满 5000 万人口 2 分，每点增加 1% 传播。另有 {len(ra)} 个科技 ID 进入协定共享判定，只有已拥有当前研究科技的协定伙伴提供共享分，每点增加 5% 科研速度，共享分不受上述传播上限约束。两项最后均受协定修正影响。详见 `{A}`、`common/static_modifiers/ztr_technology_modifiers.txt` 和 `{J}` 第 31–65 行。
- 技术许可另走 `common/treaty_articles/ztr_technology_licence.txt` 的 `ztr_licence_nuclear_reactor` 与 `ztr_licence_fusion_reactor`。受让方先掌握相应蓝图，具备研究中心以及低档或中档学术基础。还须满足开发者资格、双边关系、和平、法律或特定 AI 门槛。许可和科研协定不得混算。

## 复核

执行 `python design/90-工具/research_detail.py "模组目录" "design/06-专项表/专利与研究"`，依赖同目录的 resource_detail.py。脚本比对在研科技的部门映射与 AI 权重部门，检查全部建筑和公司匹配、12 × 14 个重心倍率、四组项目权重及导出行数。以上为静态读取，未执行游戏引擎。
"""
    (out/'README.md').write_text(lines,encoding='utf8')
    print([(k,n) for k,n,m in index],len(tech),len(ra),len(set(r[2] for r in companies)),len(set(r[2] for r in build)))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('mod_root',type=Path)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    main(args.mod_root,args.output)
