# Tech & Res 的专利与科研

数据来自 [Tech & Res 的 f199c8f 提交](https://github.com/mattia2110/tech-and-res/tree/f199c8f8fcd76e4fc6fd1de43528949a33ab1197)。以脚本键为准，中文主题为检索用工作名。所有行号从 1 开始。以下内容只覆盖模组既有机制。

## 关联表

| 数据表 | 行数 | 使用方式 |
|---|---:|---|
| [科技与专利部门](科技与专利部门.csv) | 370 | 每个科技对应一个或两个部门，按原始顺序给出等权比例。 |
| [协定科技范围](协定科技范围.csv) | 449 | 共享清单与专利清单的并集，空值表示脚本没有对应条目。 |
| [公司与专利部门](公司与专利部门.csv) | 469 | 按公司类型匹配。一个公司可能进入多个部门。 |
| [建筑与专利部门](建筑与专利部门.csv) | 87 | 仅统计已整合州。带条件的路径互斥，竖线表示多个候选。 |
| [部门总表](部门总表.csv) | 14 | 按原始内部编号排列。跨部门关系会分别计入各部门。 |
| [研究重心](研究重心.csv) | 12 | 均衡加十一项研究重心。切换需要已建研究中心并通过锁定检查。 |
| [重心部门倍率](重心部门倍率.csv) | 168 | 直接取自脚本值中的各分支，均衡取默认值。 |
| [专利常数](专利常数.csv) | 14 | 脚本值中的标量定义，是否生效须联查计算路径。 |
| [专利和协定修正来源](专利和协定修正来源.csv) | 10 | 法律、生产方式、科技和状态修正。数值保留基础倍率，机构按实际等级结算。 |
| [研究中心项目](研究中心项目.csv) | 6 | 分列启动按钮和实际日志。所列科技不替代法律、制度、政治地位等其他条件。 |
| [研究项目部门权重](研究项目部门权重.csv) | 22 | 四项专利加权的研究项目按部门相对位置计分。两个电网项目单独计算。 |

## 14 个部门如何参与研究

全表覆盖 **236 项专利关联科技**，其中 134 项对应两个部门。核对了 353 家公司类型、81 种建筑。部门是加成来源，不等同于原版科技分类。例：`satellites` 同时映射航空航天、先进电子。电信建筑采用卫星通信时，通信和航空航天各取一半有效等级，其他生产方式只进入通信。

| 编号 | 部门 | 产业系数 | 建筑种类 | 公司类型 | 科技 |
|---:|---|---:|---:|---:|---:|
| 1 | 农业与生物 | 0.5 | 23 | 80 | 17 |
| 2 | 化工 | 1.5 | 4 | 21 | 49 |
| 3 | 冶金 | 3 | 2 | 27 | 20 |
| 4 | 资源开采 | 0.75 | 15 | 67 | 11 |
| 5 | 电气 | 1.25 | 9 | 26 | 47 |
| 6 | 制造 | 1 | 5 | 56 | 7 |
| 7 | 机械 | 1 | 4 | 53 | 52 |
| 8 | 军工 | 7 | 5 | 39 | 32 |
| 9 | 航空航天 | 20 | 3 | 6 | 17 |
| 10 | 医药 | 4 | 2 | 21 | 18 |
| 11 | 消费电子 | 4 | 3 | 20 | 13 |
| 12 | 先进电子 | 7 | 2 | 3 | 40 |
| 13 | 通信 | 5 | 2 | 22 | 14 |
| 14 | 数字技术 | 3 | 5 | 28 | 33 |

1. 全球年度脉冲选择 GDP 最高的国家，延迟 180 日触发 `ztr_patent.1`。除分权国家外均纳入年度计算。研究重心切换也会触发重算。见 `common/on_actions/ztr_patent_on_actions.txt`、`events/ztr_patent_events.txt` 和 `common/scripted_effects/ztr_patent_effects.txt` 第 2292 行起。
2. 只统计已整合州的所列建筑，先以建筑等级乘就业率，再乘表中系数。医疗还加上卫生机构等级 × 识字人口百万数 × 0.2。企业按类型匹配，繁荣企业计两次。参见 `common/scripted_effects/ztr_patent_effects.txt` 第 5–596 行及 `common/script_values/ztr_patent_values.txt` 第 1–219 行。
3. 原始专利量按部门基数、相对该部门最大基数的加成（至多 50%）、公司加成（每份 5%）、产业系数、识字率、全国及部门修正、重心倍率和 0.05 缩放系数连乘。没有研究中心还要乘 0.9。部门在本国专利中的占比除以其全球占比，限制在 0.25 到 2，作为比较优势系数，乘原始数后取整。特殊战争条件仅调整军工部门。学术专利单列在地图、日志等展示总数中。
4. 本国专利与部门第一名之比经分段线性函数近似 0.75 次幂，乘 50 得位置分。部门奖励取“自身专利量加位置分”与“位置分四倍”中的较低值。一次当前研究可引用一或两个部门，后者取平均再取整。游戏规则 `no_ztr_patent_research_bonus` 可关闭此奖励。研究中心日志对每周创新力和上限同时加该值。该机制没有增加可同时研究的科技数。检查 `common/script_values/ztr_patent_values.txt` 第 960、1241、1289、1949 行起，`common/scripted_effects/ztr_patent_effects.txt` 第 1030、1275、1310、1885 行起及 `common/static_modifiers/ztr_patent_modifiers.txt` 第 4–8 行。

## 研究中心和项目

`common/decisions/ztr_unique_buildings_decision.txt` 的建造决议要求现代物理学，且未建中心、无既有筹备进程，排除革命、分离政权。行政力产出门槛按列强及以上、主要国家及以上、其他分别严格大于 1000、600、300。候选州须已整合且未分割，城市中心至少 15 级，有大学或所属国为 UNESCO 成员。组织标志、旧存档兼容与失去建筑后在首都恢复的逻辑见 `common/scripted_triggers/ztr_main_triggers.txt` 第 72–166 行、`common/scripted_effects/ztr_technology_scripts.txt`。

研究重心提供均衡和 11 种偏向，每次切换锁定 10 年。六个研究中心项目由 `ztr_rc_stage_in_progress` 互斥，放弃项目后须等两年。常规在研科技与这些项目分别计算。四个加权项目按部门位置分加权求和，乘对应基础速度系数再除以 50，基础进度至少为 1，另有条件修正。电网改造与现代化按各自日志处理。见 `common/journal_entries/ztr_je_technology.txt`、`common/journal_entries/ztr_je_atomic.txt`、`common/scripted_buttons/ztr_research_center_buttons.txt` 和 `common/script_values/ztr_patent_values.txt` 第 2372–2934 行。

## 科研协定及许可

`ztr_research_agreement` 为双边条款，解锁科技是 `international_organizations`。双方须有研究中心，提议时关系至少为 cordial、双方有空位、未触发拒绝限制、非外交博弈敌对方，条款另有维持条件。小国及以下、主要国家、列强、超级大国的名额分别为 2、3、5、8，UNESCO 成员加 2。条款成本字段为 100，双方各自每周另付本国年 GDP × 0.0005 ÷ 52 × 协定数。参见 `common/treaty_articles/ztr_research_agreement.txt`、`common/scripted_triggers/ztr_research_agreement_triggers.txt`、`common/script_values/ztr_research_values.txt` 第 56–284 行。

- 同级伙伴基准 4 分，更高每级加 2，更低每级减 1 且至少 1 分。伙伴领先科技数除以 15 后限于 0 到 8，玩家和工业扩张策略 AI 可计入。合计乘关系系数，关系值限制到 0 至 100 后乘 0.0075 并加 0.25。
- 传播分原始合计上限为 25 加每满 5000 万人口 2 分，每点增加 1% 传播。另有 449 个科技 ID 进入协定共享判定，只有已拥有当前研究科技的协定伙伴提供共享分，每点增加 5% 科研速度，共享分不受上述传播上限约束。两项最后均受协定修正影响。详见 `common/scripted_effects/ztr_ra_shared_research_effects.txt`、`common/static_modifiers/ztr_technology_modifiers.txt` 和 `common/journal_entries/ztr_je_technology.txt` 第 31–65 行。
- 技术许可另走 `common/treaty_articles/ztr_technology_licence.txt` 的 `ztr_licence_nuclear_reactor` 与 `ztr_licence_fusion_reactor`。受让方先掌握相应蓝图，具备研究中心以及低档或中档学术基础。还须满足开发者资格、双边关系、和平、法律或特定 AI 门槛。许可和科研协定不得混算。

## 复核

执行 `python design/90-工具/research_detail.py "模组目录" "design/06-专项表/专利与研究"`，依赖同目录的 resource_detail.py。脚本比对在研科技的部门映射与 AI 权重部门，检查全部建筑和公司匹配、12 × 14 个重心倍率、四组项目权重及导出行数。以上为静态读取，未执行游戏引擎。
