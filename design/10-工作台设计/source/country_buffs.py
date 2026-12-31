"""National production effects for the test area. All quantities use percentage points.

Only explicit country effects are included. A company must already be prosperous,
event rewards start at full strength, and IG traits are shown at base strength.
"""
import csv
import json
import re
from collections import defaultdict
from pathlib import Path


# The catalog omits a few parent-only groups. Expand these into direct children.
# Source: Schimotzki/Vic3database 8281a037, site/app/economy-calc.js:237–274
# and T&R's hydroponics / nuclear building group definitions.
PARENTS = {
    'bg_manufacturing': ('bg_light_industry', 'bg_heavy_industry', 'bg_military_industry', 'bg_hydroponic_farms'),
    'bg_extraction': ('bg_mining', 'bg_gold_fields', 'bg_logging', 'bg_rubber', 'bg_fishing', 'bg_whaling', 'bg_oil_extraction'),
    'bg_government': ('bg_bureaucracy', 'bg_technology', 'bg_nuclear_weapons'),
}
SOURCES = {
    'laws': '法律', 'amendments': '修正案', 'interest_group_traits': '利益集团',
    'power_bloc_identities': '国家集团', 'power_bloc_principles': '集团原则',
    'static_modifiers': '国家事件', 'character_traits': '人物特质', 'company_types': '公司繁荣',
}
NAMES = {
    'identity_continental_confederation': '大陆邦联',
    'ig_trait_ztrpol_cooperative_credit': '合作信贷',
    'ig_trait_ztrpol_farmer_blockades': '农民封锁',
    'ig_trait_ztrpol_social_partnership': '社会伙伴关系',
    'ztr_corporate_mining_subsides_modifier': '工业开采激励',
    'ztr_technoconfucian_rural_subsides_modifier': '农业稳定计划',
    'ztr_slaveholder_crackdown_modifier': '镇压奴隶主',
    'imf_austerity_accepted_modifier': '国际货币基金组织紧缩计划',
    'imf_joint_venture_modifier': '合资企业框架',
    'imf_nationalization_modifier': '经济国有化',
    'arabia_renaissance_modifier': '阿拉伯复兴',
    'usa_gilded_age': '镀金时代',
    'ztr_ex_national_ore': '本国工业优先供应矿石',
    'ztr_ex_mining_regulations': '加强采矿监管',
    'ztr_ex_petroleum_windfall': '石油暴利',
    'ztr_ex_oil_rationing': '石油配给',
    'ztr_ex_scrap_drive': '全国废料回收',
    'ztr_ex_mining_know_how': '保留本国采矿技术',
    'ztr_nuclear_reactor_licence_lapsed': '核反应堆失去供应商',
    'ztr_fusion_licence_lapsed': '聚变电站失去供应商',
}

# Search aliases for mod companies whose catalog entry only has the brand name.
# Keep the original spelling in the picker so it can also be found in the catalog.
ALIASES = {
    'Consolidated Airways': '联合航空集团', 'United Instrument Makers': '联合乐器制造商',
    'Strategic Minerals Consortium': '战略矿产联合体', 'Consolidated Pharmaceuticals': '联合制药',
    'Integrated Electronics': '综合电子', 'Integrated Software Systems': '集成软件系统',
    'General Consulting Group': '通用咨询集团', 'KLM Royal Dutch Airlines': '荷兰皇家航空',
    'Lufthansa': '汉莎航空', 'British Airways': '英国航空', 'Air France': '法国航空',
    'Swissair': '瑞士航空', 'Pan American Airways': '泛美航空',
    'Türk Hava Yollari (Turkish Airlines)': '土耳其航空', 'Emirates Airlines': '阿联酋航空',
    'Air China': '中国国际航空', 'Boeing': '波音', 'Airbus': '空中客车', 'Embraer': '巴西航空工业',
    'Bombardier': '庞巴迪', 'Comac': '中国商飞', 'Xiaomi': '小米', 'BYD': '比亚迪',
    'Toyota': '丰田', 'Honda': '本田', 'Mahindra & Mahindra': '马恒达', 'Hyundai': '现代汽车',
    'Mercedes-Benz': '梅赛德斯-奔驰', 'Volkswagen': '大众汽车', 'BMW': '宝马',
    'Ferrari': '法拉利', 'Peugeot': '标致', 'Renault': '雷诺', 'Tesla': '特斯拉',
    'General Motors': '通用汽车', 'Dacia': '达契亚', 'Rolls-Royce': '劳斯莱斯',
    'Volvo': '沃尔沃', 'Lada': '拉达', 'Hitotsubashi (Shueisha, Shogakukan, Kodansha)': '一桥集团',
    'Toei Company': '东映', 'Hachette Livre': '阿歇特出版', 'Bertelsmann': '贝塔斯曼',
    'BBC': '英国广播公司', 'Fininvest': '菲宁韦斯特', 'Grupo Televisa': '特莱维萨集团',
    'Walt Disney Company': '迪士尼', 'Deloitte': '德勤', 'McKinsey & Co': '麦肯锡',
    'Roland Berger': '罗兰贝格', 'Capgemini': '凯捷', 'Nomura Research Institute': '野村综合研究所',
    "L'Oréal": '欧莱雅', 'Shiseido': '资生堂', 'Unilever': '联合利华', 'Beiersdorf': '拜尔斯道夫',
    'Nintendo': '任天堂', 'Atari': '雅达利', 'Valve': '维尔福', 'Ubisoft': '育碧',
    'Paradox Interactive': '悖论互动', 'Sega': '世嘉', 'Krafton': '魁匠团',
    'CD Projekt': '波兰游戏工作室', 'Codemasters': '代码大师', 'Electronic Arts': '艺电',
    'Shein': '希音', 'Amazon': '亚马逊', 'Alibaba Group': '阿里巴巴集团',
    'Steinway & Sons': '施坦威', 'Yamaha': '雅马哈', 'IKEA': '宜家', 'Electrolux': '伊莱克斯',
    'Haier': '海尔', 'Bosch': '博世', 'LG': '乐金', 'Whirlpool': '惠而浦', 'Arçelik': '阿奇立克',
    'Indesit': '意黛喜', 'Mabe': '马贝', 'Fagor': '法格',
    'Broken Hill Propretary Company': '必和必拓', 'Union Minière du Haut-Katanga': '上加丹加矿业联盟',
    'CAMECO': '卡梅科', 'Compagnie Générale des Matières Nucléaires (Orano)': '法国核材料总公司',
    'Kazatomprom': '哈萨克斯坦国家原子能公司', 'Rosatom': '俄罗斯国家原子能公司',
    'Glencore': '嘉能可', 'Southern Copper Corporation': '南方铜业', 'Rio Tinto': '力拓',
    'China Rare Earth Group': '中国稀土集团', 'Petrobras': '巴西石油', 'Sinopec': '中国石化',
    'TotalEnergies': '道达尔能源', 'British Petroleum': '英国石油',
    'Ente Nazionale Idrocarburi (ENI)': '埃尼集团', 'Gazprom': '俄罗斯天然气工业',
    'Saudi Aramco': '沙特阿美', 'Novartis': '诺华', 'Sanofi': '赛诺菲', 'Bayer': '拜耳',
    'Takeda Pharmaceuticals': '武田制药', 'AstraZeneca': '阿斯利康', 'Novo Nordisk': '诺和诺德',
    'Apple': '苹果', 'Samsung': '三星', 'Intel': '英特尔', 'ASML': '阿斯麦', 'TSMC': '台积电',
    'Foxconn': '富士康', 'Microsoft': '微软', 'SAP': '思爱普', 'Huawei': '华为',
    'Tokyo Tsushin Kogyo (Sony)': '东京通信工业（索尼）', 'NVIDIA': '英伟达',
    'Alphabet (Google)': '谷歌母公司', 'Mistral AI': '密斯特拉尔人工智能', 'Baidu': '百度',
    'Cohere': '科希尔', 'Louis Vuitton': '路易威登', 'Hermès': '爱马仕', 'Prada': '普拉达',
    'Gucci': '古驰', "Levi's": '李维斯', 'Nike': '耐克', 'Adidas': '阿迪达斯',
    'H&M': '海恩斯莫里斯', 'Primark': '普利马克',
}


def _production(values, objects):
    totals = defaultdict(float)
    for key, raw in values:
        if key == 'building_throughput_add':
            scopes = ['all']
        elif m := re.fullmatch(r'building_group_(bg_.+)_throughput_add', key):
            scopes = ['building_groups:' + g for g in PARENTS.get(m[1], (m[1],))]
        elif m := re.fullmatch(r'(building_.+)_throughput_add', key):
            scopes = ['buildings:' + m[1]]
        elif m := re.fullmatch(r'goods_(input|output)_(.+)_mult', key):
            good = 'goods:' + m[2]
            if good in objects:
                totals[m[1], 'all', good] += float(raw)
            continue
        else:
            continue
        for scope in scopes:
            if scope == 'all' or scope in objects:
                totals['tp', scope, None] += float(raw)
    return [dict(metric=metric, scope=scope, value=round(100 * value, 8),
                 **({'good': good} if good else {}))
            for (metric, scope, good), value in totals.items() if round(value, 10)]


def _event_sources(conn):
    """Check the actual recipient. Never follow a state or building scope."""
    result = {}

    def walk(node, event):
        if isinstance(node, list):
            for entry in node:
                walk(entry, event)
        elif isinstance(node, dict):
            for key in ('if', 'else_if', 'else'):
                if key in node:
                    walk(node[key], event)
            mods = node.get('add_modifier', [])
            for m in mods if isinstance(mods, list) else [mods]:
                if isinstance(m, dict) and 'multiplier' not in m:
                    result[m['name']] = event

    for event, raw in conn.execute("SELECT id,fields FROM entry WHERE kind='events' AND layer='Tech & Res' AND fields LIKE '%add_modifier%'"):
        rec = json.loads(raw)
        if rec.get('type') == 'country_event':
            walk(rec.get('option'), event)
    return result


def _principle(text):
    # Only the full-membership segment has a known national scope.
    if not text.startswith('[全员] '):
        return
    terms = {
        '农业': 'building_group_bg_agriculture', '港口建筑': 'building_port',
        '汽车厂建筑': 'building_automotive_industry', '武器厂建筑': 'building_arms_industry',
        '火炮铸造厂建筑': 'building_artillery_foundry', '造船厂建筑': 'building_shipyard',
    }
    for item in text[5:].split('|')[0].split('；'):
        m = re.fullmatch(r'(.+)吞吐量 ([+-][0-9.]+)', item.strip())
        if m and m[1] in terms:
            yield terms[m[1]] + '_throughput_add', m[2]


def country_buffs(conn, objects):
    events = _event_sources(conn)
    people = defaultdict(list)
    path = Path(__file__).resolve().parents[2] / '06-专项表/原版世界/04-人物与组织/05-人物修正.csv'
    with path.open(encoding='utf-8-sig', newline='') as inp:
        for row in csv.DictReader(inp):
            if row['作用域'] == 'country_modifier':
                people[row['特质ID']].append((row['修正ID'], row['值']))

    records = {}
    for kind in SOURCES:
        rows = conn.execute("""
            SELECT id,name,layer,operation,fields FROM entry
            WHERE kind=? AND layer IN ('原版','Tech & Res')
            ORDER BY layer='Tech & Res',rowid
        """, (kind,))
        for uid, raw_name, layer, op, raw in rows:
            rec = json.loads(raw)
            group = None
            if kind == 'company_types':
                if layer == '原版':
                    values = [(k, v) for k, sep, v in rec.get('prosperity', []) if sep == '=']
                else:
                    values = list(rec.get('prosperity_modifier', {}).items())
            elif kind == 'static_modifiers':
                if uid not in events or uid not in NAMES:
                    continue
                values = list(rec.items())
                group = events[uid]
            elif kind == 'character_traits':
                values = people.get(uid, [])
            elif kind == 'power_bloc_principles':
                values = list(_principle(rec.get('effects', '')))
                group = rec.get('group')
            elif kind == 'power_bloc_identities':
                # Member and leader share the same direct production bonus.
                members = rec.get('non_leader_modifier', {})
                values = [(k, v) for k, v in members.items() if rec.get('leader_modifier', {}).get(k) == v]
            else:
                if kind == 'laws':
                    group = rec.get('group')
                if layer == '原版':
                    values = [(m['id'], m['value']) for m in rec.get('effects', {}).get('modifier', [])]
                else:
                    values = list(rec.get('modifier', {}).items())
            # REPLACE discards all previous modifiers. INJECT adds its deltas.
            if op == 'INJECT' and uid in records:
                values = records[uid][3] + values
            name = NAMES.get(uid, objects.get(kind + ':' + uid, {}).get('n', raw_name))
            if kind == 'company_types' and name in ALIASES:
                name = f'{ALIASES[name]}（{name}）'
            records[uid] = (kind, name, group, values)

    result = []
    for uid, (kind, name, group, values) in records.items():
        effects = _production(values, objects)
        if effects:
            result.append(dict(id=uid, name=name, source=SOURCES[kind], effects=effects,
                               **({'group': group} if group else {})))
    return result
