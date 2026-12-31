"""Build the scenario's infrastructure metadata, without writing to the archive.

The vanilla building-group records in this snapshot contain membership only.
Reference rates and the assumed per-state base of 3 follow Schimotzki/Vic3database
8281a037d81b3829f9b51db84f0edae8aea7580f, site/app/economy-calc.js lines
201–273, 592–613, 1635–1638. Explicit mod declarations override this fallback.
"""
import json
import re


# Per-level usage, with shared parent groups expanded where the project only
# retains their children. Leave absent categories unidentified rather than
# inferring a value from the category name.
REFERENCE = {
    'bg_light_industry': 1.5, 'bg_heavy_industry': 2.5, 'bg_military_industry': 2,
    'bg_ship_construction': 2, 'bg_mining': 2, 'bg_oil_extraction': 2,
    'bg_power': 2, 'bg_construction': 2, 'bg_agriculture': 1,
    'bg_ranching': 1, 'bg_plantations': 1, 'bg_logging': 1, 'bg_rubber': 1,
    'bg_whaling': 1, 'bg_fishing': 1, 'bg_government': 1, 'bg_arts': .5,
    'bg_trade': .5, 'bg_owner_buildings': .1, 'bg_cossack_host': 0,
    'bg_subsistence_agriculture': 0, 'bg_subsistence_ranching': 0,
    'bg_gold_fields': 0, 'bg_manor_houses': 0, 'bg_private_infrastructure': 0,
    'bg_public_infrastructure': 0, 'bg_canals': 0,
}
PARENT = {
    'bg_staple_crops': 'bg_agriculture', 'bg_bureaucracy': 'bg_government',
    'bg_technology': 'bg_government', 'bg_financial_districts': 'bg_owner_buildings',
    'bg_company_headquarter': 'bg_owner_buildings',
    'bg_company_regional_headquarter': 'bg_owner_buildings',
}
USAGE = '每级基础设施使用量'
FIXED = '每级固定基础设施'
STAFFED = '每级满员基础设施'
CARS = '每单位汽车消费提供的基础设施'
POP_PCT = '人口基础设施修正（%）'

LABELS = {
    'state_infrastructure_mult': '基础设施',
    'state_infrastructure_from_population_add': '每十万人基础设施',
    'state_infrastructure_from_population_mult': '每十万人基础设施',
    'state_infrastructure_from_population_max_add': '人口基础设施上限',
    'state_infrastructure_from_population_max_mult': '人口基础设施上限',
    'state_infrastructure_from_automobiles_consumption_add': '汽车消费基础设施',
    'building_group_bg_construction_infrastructure_usage_mult': '建造部门基础设施占用',
}


def _display(key, value):
    return LABELS[key] + ' ' + (f'{value*100:+g}%' if key.endswith('_mult') else f'{value:+g}')


def _principles(text):
    if not text.startswith('[全员] '):
        return
    keys = {
        '基础设施': 'state_infrastructure_mult',
        '来自人口的基础设施上限': 'state_infrastructure_from_population_max_mult',
        '每100,000人口产生的基础设施': 'state_infrastructure_from_population_mult',
        '建造部门建筑基础设施使用量': 'building_group_bg_construction_infrastructure_usage_mult',
    }
    for piece in text[5:].split('|')[0].split('；'):
        match = re.fullmatch(r'(.+) ([+-]?[0-9.]+)%', piece.strip())
        if match and match[1] in keys:
            yield keys[match[1]], float(match[2])/100


def _items(block):
    for part in block if isinstance(block, list) else (block,):
        if isinstance(part, dict):
            yield from part.items()


def prepare_infra(conn, objects):
    """Read vanilla first, then replace or add individual mod effects."""
    usage = dict(REFERENCE)
    parents = dict(PARENT)
    exact = set()
    pm = {}
    buffs = {}
    unit = json.loads(conn.execute(
        "SELECT fields FROM entry WHERE layer='原版' AND kind='defines' "
        "AND id='NPops.INDIVIDUALS_PER_POP_INFRASTRUCTURE'"
    ).fetchone()[0])['value']
    for layer, kind, key, op, raw in conn.execute("""
        SELECT layer,kind,id,operation,fields FROM entry
        WHERE layer IN ('原版','Tech & Res') AND kind IN
        ('building_groups','production_methods','state_regions','company_types',
         'power_bloc_principles','interest_group_traits')
        ORDER BY layer='Tech & Res',rowid
    """):
        uid = kind+':'+key
        if uid not in objects:
            continue
        data = json.loads(raw)
        if kind == 'building_groups':
            if 'infrastructure_usage_per_level' in data:
                usage[key] = data['infrastructure_usage_per_level']
                exact.add(key)
            if data.get('parent_group'):
                parents[key] = data['parent_group']
        elif kind == 'production_methods':
            if op != 'INJECT':
                pm[key] = {}
            rec = pm.setdefault(key, {})
            if layer == '原版':
                # Experimental Trains is the only remaining vanilla direct
                # supply PM after overrides. The summary lacks its scaling
                # split, so use full worker scaling and flag the approximation.
                for token in data.get('台账_1.15.3', {}).get('effects', '').split('；'):
                    if match := re.fullmatch(r'\[州\] 基础设施 ([+-]?[0-9.]+)', token.strip()):
                        rec[STAFFED] = float(match[1])
                        rec['estimatedScale'] = True
                    if match := re.fullmatch(r'\[州\] 每100,000人口产生的基础设施 ([+-]?[0-9.]+)%', token.strip()):
                        rec[POP_PCT] = float(match[1])
            else:
                for scale, mods in _items(data.get('state_modifiers')):
                    for field, value in _items(mods):
                        if not field.startswith('state_infrastructure'):
                            continue
                        prop = {
                            ('level_scaled','state_infrastructure_add'): FIXED,
                            ('workforce_scaled','state_infrastructure_add'): STAFFED,
                            ('unscaled','state_infrastructure_from_automobiles_consumption_add'): CARS,
                        }[scale, field]
                        rec[prop] = rec.get(prop, 0) + value
        elif kind == 'state_regions':
            # These are the static, pre-event traits recorded for this region.
            traits = data.get('资源表_1.15.3', {}).get('traits', {})
            total, mult = 0, 0
            for trait in traits.values():
                mods = trait.get('modifiers', {})
                total += mods.get('state_infrastructure_add', 0)
                mult += mods.get('state_infrastructure_mult', 0)
            if total or mult:
                objects[uid]['infraTerrain'] = [total, round(100*mult, 6)]
        else:
            if kind == 'power_bloc_principles':
                values = _principles(data.get('effects', ''))
            elif kind == 'interest_group_traits':
                values = _items(data.get('modifier'))
            elif layer == '原版':
                values = ((k, v) for k, eq, v in data.get('prosperity', []) if eq == '=')
            else:
                values = _items(data.get('prosperity_modifier'))
            if op != 'INJECT':
                buffs[key] = {}
            fx = buffs.setdefault(key, {})
            for field, val in values:
                if field in LABELS:
                    fx[field] = fx.get(field, 0) + float(val)
    for uid, record in objects.items():
        if uid.startswith('building_groups:'):
            source = uid.split(':', 1)[1]
            seen = set()
            while source not in usage and source in parents and source not in seen:
                seen.add(source)
                source = parents[source]
            record['v'][USAGE] = usage.get(source, 0)
            record['infraSource'] = 'mod' if source in exact else 'reference' if source in usage else 'unknown'
    for key, values in pm.items():
        if not values:
            continue
        record = objects['production_methods:'+key]
        if values.pop('estimatedScale', False):
            record['infraEstimatedScale'] = True
        record['v'].update(values)
    return {
        'unit': unit, 'base': 3,
        'buffs': {k: {'effects': fx, 'label': '，'.join(_display(a,b) for a,b in fx.items())}
                  for k,fx in buffs.items() if fx},
    }
