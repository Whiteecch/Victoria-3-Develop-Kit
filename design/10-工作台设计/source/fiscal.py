"""Read tax-law brackets and occupations from the planning database."""
import json

_LEVELS = ('very_low', 'low', 'medium', 'high', 'very_high')
_FIELDS = {
    'tax_income_add': 'income',
    'tax_dividends_add': 'dividend',
    'tax_per_capita_add': 'poll',
    'tax_land_add': 'land',
    'tax_consumption_add': 'consumption',
}


def prepare_fiscal(conn, objects):
    """Return plain JSON data. The current T&R layer does not override these laws."""
    laws = []
    land = set()
    for layer, kind, key, raw in conn.execute("""
        SELECT layer,kind,id,fields FROM entry
        WHERE layer IN ('原版','Tech & Res') AND kind IN ('laws','pop_types')
        ORDER BY layer='Tech & Res', rowid
    """):
        record = json.loads(raw)
        uid = kind + ':' + key
        if kind == 'pop_types':
            if record.get('pays_land_tax') in (True, 'yes'):
                land.add(uid)
            elif 'pays_land_tax' in record:
                land.discard(uid)
            continue
        if record.get('group') != 'lawgroup_taxation':
            continue
        if layer != '原版':
            raise ValueError('需核对模组对税法各档的覆盖规则 ' + uid)
        levels = []
        for level in _LEVELS:
            rates = dict.fromkeys(_FIELDS.values(), 0)
            for entry in record['effects']['tax_modifier_' + level]:
                field = _FIELDS[entry['id']]
                # Percentages in the source already use fractions. Head and
                # land taxes are fixed annual amounts per employed taxpayer.
                if entry['percent'] != (field not in ('land', 'poll')):
                    raise ValueError('税率单位与设定不符 ' + uid)
                rates[field] += float(entry['value'])
            levels.append(rates)
        laws.append({
            'id': uid, 'name': objects[uid]['n'], 'levels': levels,
            'techs': ['technologies:' + x for x in record.get('unlocking_technologies', [])],
        })
    if len(laws) != 5 or not land:
        raise ValueError('请检查五类税法及土地税适用职业')
    laws.sort(key=lambda law: objects[law['id']].get('v', {}).get('进步性', 0))
    return {'laws': laws, 'landPayers': sorted(land),
            'goods': [uid for uid in objects if uid.startswith('goods:')]}
