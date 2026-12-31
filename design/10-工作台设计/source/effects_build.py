"""将 1.15.3 资料库与 Tech & Res 声明合成策划用修正。只读。"""
import sqlite3, json, re, collections
from decimal import Decimal
from pathlib import Path
home = Path(__file__).resolve().parent
database = home.parents[1]/'07-结构化数据'/'设定库.sqlite3'
db = sqlite3.connect(database.as_uri()+'?mode=ro', uri=True)
def rows(kind):
    for layer, ident, operation, data, zh in db.execute("SELECT layer,id,operation,fields,name FROM entry WHERE kind=? AND layer IN ('原版','Tech & Res') ORDER BY rowid", (kind,)):
        yield layer, ident, operation, json.loads(data), zh

def zhmap(kind):
    return {i:name for _,i,_,_,name in rows(kind)}

# 独立的定值、百分比、开关清单。标签用中文，并避免对同名修正的二次推断。
def mapping(table):
    return dict(r.split(maxsplit=1) for r in table.splitlines() if r.strip())

number=mapping("""
country_agitator_slots_add 潜在鼓动者名额
country_free_charters_add 免费公司特许
country_max_companies_add 公司数量上限
country_max_weekly_construction_progress_add 每周最大建造进度
country_ship_group_capital_ships_construction_progress_max_add 主力舰最大建造进度
state_expected_sol_from_literacy 识字率带来的生活水平期望
state_infrastructure_from_automobiles_consumption_add 居民汽车消费带来的基础设施
state_infrastructure_from_population_add 每十万人产生的基础设施
state_infrastructure_from_population_max_add 人口提供的基础设施上限
state_tax_capacity_add 征税能力
building_economy_of_scale_level_cap_add 规模经济等级上限
unit_army_defense_add 陆军防御力
""")
percent=mapping("""
building_cash_reserves_mult 现金储备上限
building_minimum_wage_mult 最低工资
building_nationalization_cost_mult 国有化成本
building_throughput_add 建筑吞吐量
character_convoy_protection_mult 船队保护
country_admiral_rank_impact_mult 海军将领对国际地位的影响
country_authority_mult 权威力
country_diplomatic_play_maneuvers_mult 每次外交博弈的行动力
country_general_rank_impact_mult 陆军将领对国际地位的影响
country_government_dividends_efficiency_add 政府分红效率
country_improve_relations_speed_mult 改善关系速度
country_infamy_decay_mult 恶名衰减速度
country_infamy_generation_against_unrecognized_mult 对未受认可国家产生的恶名
country_infamy_generation_mult 恶名产生
country_influence_mult 影响力
country_loan_interest_rate_add 贷款利率
country_military_goods_cost_mult 军用商品开支
country_military_wages_mult 军人薪资
country_minting_mult 铸币
country_port_connection_cost_mult 港口连接成本
country_prestige_mult 威望
country_resource_discovery_chance_mult 资源发现几率
country_ship_construction_efficiency_add 舰船建造效率
country_society_tech_research_speed_mult 社会科技研究速度
country_support_separatism_resistance_mult 抵抗外部支持分离主义
country_support_separatism_strength_mult 支持分离主义的力度
country_tech_research_speed_mult 科技研究速度
country_voting_power_mult 每票政治力量
country_war_support_battles_decrease_mult 战败对战争支持度的影响
country_war_support_battles_increase_mult 战胜对战争支持度的影响
country_war_support_casualties_mult 伤亡对战争支持度的影响
country_ztr_research_agreements_mult 科研协定效果
military_formation_army_movement_speed_mult 陆军移动速度
military_formation_attrition_risk_mult 部队损耗风险
military_formation_mobilization_speed_mult 动员速度
military_formation_organization_gain_mult 每日组织度恢复
political_movement_radicalism_from_enactment_disapproval_mult 反对立法产生的政治运动激进度
ship_accuracy_mult 舰船命中率
ship_armor_mult 舰船装甲
ship_crew_damage_mult 对船员伤害
ship_crew_experience_gain_mult 船员经验获取
ship_critical_hit_chance_mult 舰船暴击几率
ship_detection_mult 舰船侦测
ship_hit_points_max_mult 舰船耐久上限
ship_hull_damage_mult 对船体伤害
ship_screening_mult 舰船护卫能力
ship_ship_type_supply_ship_supply_capacity_mult 补给船补给容量
state_bureaucracy_population_base_cost_factor_mult 人口基础行政力开支
state_conscription_rate_mult 可征召营队
state_decree_cost_mult 法令成本
state_dependent_wage_mult 受抚养人口收入
state_education_access_add 受教育机会
state_education_access_wealth_add 每级财富带来的受教育机会
state_harvest_condition_disease_outbreak_duration_mult 疫病暴发持续时间
state_harvest_condition_disease_outbreak_impact_mult 疫病暴发影响
state_harvest_condition_flood_impact_mult 洪灾影响
state_incorporation_speed_mult 地区整合速度
state_literacy_growth_add 识字率增长
state_market_access_price_impact 市场接入度的价格影响
state_max_trade_advantage_from_capacity_add 贸易容量提供的贸易优势上限
state_mortality_mult 死亡率
state_mortality_turmoil_mult 动乱造成的死亡率
state_political_strength_from_wealth_mult 来自财富的政治力量
state_pollution_reduction_health_mult 污染对人群健康的危害减免
state_pop_qualifications_mult 人群资质增长
state_radicals_from_political_movements_mult 来自政治运动的激进派
state_trade_capacity_mult 贸易容量
state_turmoil_effects_mult 动乱影响
state_urbanization_per_level_mult 每级建筑产生的城镇化
state_working_adult_ratio_add 劳动人口比例
unit_army_defense_mult 陆军防御力
unit_army_offense_mult 陆军进攻力
unit_devastation_mult 部队造成的破坏
unit_experience_gain_mult 陆军每周经验获取
unit_kill_rate_add 击杀率
unit_morale_damage_mult 士气伤害
unit_morale_loss_mult 士气损失
unit_provinces_captured_mult 占领省份数量
""")
switch=mapping("""
country_allow_decolonization_mechanics_bool 启用非殖民化
country_allow_everywhere_gas_extraction_bool 允许各地开采天然气
country_allow_int_org_participation_bool 允许参加国际组织
country_allow_intercontinental_nuclear_strike_bool 允许洲际核打击
country_allow_multiple_alliances_bool 允许多个同盟
country_allow_superpower_mechanics_bool 启用超级大国机制
country_ban_slavery_no_infamy_bool 废除奴隶制不产生恶名
country_disable_greener_grass_campaign_bool_tt 禁用鼓励移民法令提示
country_homeland_infamy_reduction_bool 降低本土恶名
country_liberate_without_secession_movement_bool 无分离主义运动时可解放国家
country_shared_language_infamy_reduction_bool 共同语言降低恶名
country_unlocks_nuclear_de_escalation_treaty_bool 解锁核降级条约
country_unlocks_pause_nuclear_weapons_development_bool 解锁暂停核武器开发条款
country_unlocks_ztr_research_agreement_bool 解锁科研协定
country_unlocks_ztr_un_vote_commitment_against_bool 解锁联合国反对票承诺
country_unlocks_ztr_un_vote_commitment_support_bool 解锁联合国赞成票承诺
increase_nuclear_strike_defence_bool_tt 显示核打击防御增强提示
increase_nuclear_strike_power_bool_tt 显示核打击威力增强提示
""")
for i,name in zhmap('buildings').items():
    percent[i+'_throughput_add']=name+'吞吐量'
    number['state_'+i+'_max_level_add']=name+'等级上限'
for i,name in zhmap('building_groups').items():
    percent['building_group_'+i+'_throughput_add']=name+'类建筑吞吐量'
for i,name in zhmap('goods').items():
    percent['goods_input_'+i+'_mult']=name+'投入量'
    percent['goods_output_'+i+'_mult']=name+'产出量'
for i,name in zhmap('pop_types').items():
    percent['state_'+i+'_investment_pool_efficiency_mult']=name+'投资池贡献效率'
for i,name in zhmap('interest_groups').items():
    percent['interest_group_'+i+'_pol_str_mult']=name+'政治力量'
for i,name in {**zhmap('institutions'),'institution_environmental_policy':'环境政策','institution_higher_education':'高等教育与研发'}.items():
    number['country_'+i+'_max_investment_add']=name+'机构投入上限'
    percent['country_institution_cost_'+i+'_mult']=name+'机构维持成本'
for i,name in mapping("""
aircraft_carrier 航空母舰
modern_battleship 现代战列舰
modern_cruiser 现代巡洋舰
modern_destroyer 现代驱逐舰
nuclear_carrier 核动力航母
nuclear_submarine 核潜艇
submarine 潜艇
""").items():
    percent['ship_ship_type_'+i+'_hull_damage_mult']=name+'对船体伤害'
for i,name in mapping("""
advanced_mechanized_infantry 先进机械化步兵
main_battle_tanks 主战坦克
mechanized_infantry 机械化步兵
modern_heavy_tank 现代重型坦克
modern_light_tanks 现代轻型坦克
modern_mechanized_infantry 现代机械化步兵
self_propelled_artillery 自行火炮
squad_infantry 步兵班
trench_infantry 堑壕步兵
""").items():
    percent['unit_combat_unit_type_'+i+'_offense_mult']=name+'进攻力'
    number['unit_combat_unit_type_'+i+'_offense_add']=name+'进攻力'


def effect(k,value):
    if k in switch:
        assert value in ('yes','no','是','否')
        return dict(label=switch[k],value='是' if value in ('yes','是') else '否',unit='',scale=1,key=k)
    assert k in number or k in percent,k
    label=percent.get(k,number.get(k))
    assert re.search('[\u4e00-\u9fff]',label) and '_' not in label, (k,label)
    scale=100 if k in percent else 1
    raw=str(value)
    if raw.endswith('%'):
        assert scale==100,k
        display=Decimal(raw[:-1])
    else:
        display=Decimal(raw)*scale
    x=int(display) if display==int(display) else float(display)
    return dict(label=label,value=x,unit='%' if scale==100 else '',scale=scale,key=k)

h={i:d for l,i,o,d,n in rows('technologies') if l=='原版'}
namekey={d['zh']:i for i,d in h.items()}
assert len(namekey)==len(h)==179
data={i:[] for i in h}
# 以原版修正反向引用核准中文概要。保留「混凝土船坞」概要中遗漏的建造进度。
for l,i,o,d,n in rows('modifier_type_definitions'):
    if l=='原版':
        for ent in d.get('sources',[]):
            if ent['cat']=='科技':
                data[namekey[ent['zh']]].append(effect(i,ent['val']))
    else:
        if i in percent:assert d.get('percent')=='yes',(i,d)
        if i in switch:assert d.get('boolean')=='yes',(i,d)
# 反向引用未列出识字率修正；其余只含解锁和过渡说明的字符串不纳入。
for i,d in h.items():
    for text in d.get('modifier','').split('；'):
        m=re.fullmatch(r'来自识字率的生活水平最低期望 ([+-][\d.]+)',text)
        if m:
            data[i].append(effect('state_expected_sol_from_literacy',m[1]))
assert sum(map(len,data.values()))==207
(home/'vanilla_effects.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
# 条件说明依据本轮快照 on_researched 与作者英文提示文本。提示入口与实际效果分开呈现。
actions={
    'verrier_modern_physics_tech':'地图显示铀矿藏。建成研究中心后，当前研究所属领域的专利可加快研发。',
    'feminism':'首次研究完成后，具有自由主义、平等主义或普世主义的利益集团会分别采用对应的现代主张。',
    'quartz_glass':'地图显示高级矿石的矿藏分布。',
    'bauxite_processing':'地图显示铝土矿的矿藏分布。',
    'national_power_grid':'解锁供电改造项目，可将地方供电体系改建为全国供电体系。',
    'high_voltage_transmission':'解锁全国供电体系的现代化改造项目。',
    'rare_earths':'地图显示稀土矿藏的分布。',
    'smart_energy_grid':'解锁启动聚变反应堆研究计划的选项。',
    'socialdemocracy':'国家的意识形态倾向稳定至少四年后，利益集团可根据该倾向采纳新的主张。'
}
assert set(actions)=={i for layer,i,mode,f,n in rows('technologies') if layer=='Tech & Res' and 'on_researched' in f}
(home/'tech_actions.json').write_text(json.dumps(actions,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

for layer,i,mode,f,n in rows('technologies'):
    if layer!='Tech & Res':continue
    if mode in ('REPLACE','REPLACE_OR_CREATE','定义'):
        data[i]=[]
    else:
        assert mode=='INJECT' and i in data
    values=f.get('modifier',{})
    for mod in values if isinstance(values,list) else [values]:
        for k,v in mod.items():
            assert not isinstance(v,(dict,list))
            assert not any(r['key']==k for r in data[i]), (i,k)
            data[i].append(effect(k,v))
assert len(data)==449
db.close()
assert data['reinforced_concrete'][0]['value']==15 and data['reinforced_concrete'][1]['value']==2
assert data['operating_systems'][0]['value']==5
assert not data['camera']
print('techs',len(data),'modified',sum(bool(a) for a in data.values()),'count',sum(map(len,data.values())))
print('types',collections.Counter('switch' if isinstance(a['value'],str) else 'pct' if a['unit'] else 'scalar' for lines in data.values() for a in lines))
print('sample',data['reinforced_concrete'])
(home/'tech_effects.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

