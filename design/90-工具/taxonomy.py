# 编号表示查阅顺序，不表示游戏执行次序。
FAMILIES={
'01-研究与解锁': 'eras 科技时代 | technologies 科技 | history_research 开局研究 | game_rules 游戏规则 | patent_sectors 专利部门 | research_focus 研究重心 | research_projects 研究中心项目',
'02-商品与流通': 'goods 商品与原料 | prestige_goods 名贵商品 | company_types 公司 | trade 贸易与市场',
'03-职业与消费': 'pop_types 职业与收入 | qualifications 职业资质 | pop_needs 消费需求与替代 | buy_packages 财富等级消费包 | acceptance 接纳等级 | social_hierarchies 社会等级制 | qualification_mods 资质影响来源',
'04-建筑与生产': 'building_groups 建筑组 | buildings 建筑 | production_method_groups 生产方式组 | production_methods 生产方式 | history_buildings 开局建筑脚本',
'05-地理与自然资源':'state_regions 州域与资源 | strategic_regions 战略区域 | geographic_regions 地理区域 | state_traits 州特质 | harvest_condition_types 收成与自然灾害 | history_states 开局州权属脚本',
'06-国家与人口':'country_definitions 国家定义 | country_start 开局国家综合 | cultures 文化 | culture_traits 文化特征 | culture_families 文化特征组 | religions 宗教 | characters 历史人物 | character_traits 人物特质 | dynamic_country_names 动态国名 | name_pools 姓名池索引',
'07-法律与行政':'law_groups 法律组 | laws 法律 | amendments 修正案 | institutions 机构 | decrees 法令',
'08-政治与社会':'interest_groups 利益集团 | interest_group_traits 利益集团特质 | ideologies 意识形态 | parties 政党 | political_movements 政治运动 | political_movement_pop_support 运动支持 | political_lobbies 政治游说团 | political_lobby_appeasement 游说团满意度',
'09-外交与集团':'diplomatic_actions 外交行动 | diplomatic_plays 外交博弈 | diplomatic_catalysts 外交催化剂 | treaty_articles 条约条款 | subject_types 附属关系 | power_bloc_identities 集团认同 | power_bloc_principle_groups 集团原则组 | power_bloc_principles 集团原则 | blocs 开局集团 | history_diplomacy 外交初始化 | history_power_blocs 集团初始化',
'10-军队与战争':'combat_unit_types 战斗单位 | mobilization_option_groups 动员选项组 | mobilization_options 动员选项 | ship_types 舰型 | ship_modification_slots 舰船改装槽 | ship_modifications 舰船改装 | ship_name_definitions 舰船命名 | war_goals 战争目标',
'11-事件与决策':'journal_entry_groups 日志组 | journal_entries 日志条目 | decisions 决议 | events 事件 | achievements 成就条件 | history_global 全局开局逻辑',
'12-系统规则与计算':'defines 全局参数 | static_modifiers 静态修正 | modifier_type_definitions 修正类型 | script_values 脚本值 | scripted_triggers 脚本条件 | scripted_effects 脚本效果 | on_actions 触发时机 | ai_strategies AI策略',
'13-交互与表现':'scripted_buttons 脚本按钮 | scripted_guis 脚本界面 | scripted_progress_bars 进度条 | messages 消息 | game_concepts 概念 | customizable_localization 条件本地化 | coat_of_arms 纹章 | flag_definitions 旗帜 | named_colors 配色 | gui_files 界面组件',
'14-脚本接口字典':'api_modifiers 修正键与作用域 | api_scopes 作用域 | api_targets 作用域切换 | api_effects 效果接口 | api_triggers 条件接口 | api_hooks 回调接口',
}
CATS={}
for family,items in FAMILIES.items():
 for i,item in enumerate(items.split(' | '),1):
  typ,label=item.split(' ',1)
  CATS[typ]=(family,f'{i:02}-{label}')
def title(typ):return CATS[typ][1][3:]
