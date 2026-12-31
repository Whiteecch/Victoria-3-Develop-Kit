"""Build a standalone, read-only comparison from the same records as the editor."""
import json


def package_view(conn, objects, src):
    records = {(layer,kind,key):json.loads(raw) for layer,kind,key,raw in conn.execute(
        "select layer,kind,id,fields from entry where kind in ('buy_packages','pop_needs') and layer in ('原版','Tech & Res')")}
    order = [k for k in objects if k.startswith('pop_needs:')]
    packages = []
    for level in range(1,100):
        key = 'wealth_' + str(level)
        obj = objects['buy_packages:' + key]
        original = records['原版','buy_packages',key]
        vanilla = {'pop_needs:'+k:v for k,v in original['goods'].items()}
        extra = records.get(('Tech & Res','buy_packages',key),{}).get('goods',{})
        merged = dict(obj['budget'])
        expected = {**vanilla, **{'pop_needs:'+k:v for k,v in extra.items()}}
        assert merged == expected and len(merged) == len(obj['budget'])
        assert sum(vanilla.values()) == original['total']
        obj['baseTotal'] = original['total']
        obj['v']['总量'] = sum(merged.values())
        packages.append({'level':level, 'power':original['political_strength'],
                         'base':[vanilla.get(k,0) for k in order],
                         'now':[merged.get(k,0) for k in order]})
    groups = []
    for pos,uid in enumerate(order):
        key = uid.split(':',1)[1]
        rec = objects[uid]
        old = records.get(('原版','pop_needs',key),{})
        patch = records.get(('Tech & Res','pop_needs',key),{})
        prev = {'goods:'+x['goods']:[x['weight'],x['min_supply_share'],x['max_supply_share']] for x in old.get('entries',[])}
        current = {g:[w,lo,hi] for g,w,lo,hi in rec['needs']}
        changes = patch.get('entry', [])
        if isinstance(changes,dict):
            changes = [changes]
        expected = {} if 'default' in patch else dict(prev)
        for x in changes:
            expected['goods:'+x['goods']] = [x['weight'],x['min_supply_share'],x['max_supply_share']]
        assert current == expected, uid
        extras = {'obsession_demand_min':'痴迷需求下限','obsession_demand_mult':'痴迷需求倍率',
                  'prestige_goods_demand_increase':'名贵商品需求增量'}
        rows = []
        for g in dict.fromkeys([*current,*prev]):
            goods = objects[g]
            rows.append({'name':goods['n'],'base':prev.get(g),'now':current.get(g),'price':goods.get('p')})
        ages = [p['level'] for p in packages if p['now'][pos]]
        assert ages == list(range(ages[0],ages[-1]+1))
        default = 'goods:'+patch.get('default',old.get('default',''))
        assert default in current
        groups.append({'name':rec['n'],'start':ages[0],'end':ages[-1],'items':rows,
                       'extras':[label+' '+str(patch[k]) for k,label in extras.items() if k in patch],
                       'default':objects[default]['n'],'changed':bool(patch),'new':not old})
    assert len(groups)==16 and sum(bool(x['now']) for g in groups for x in g['items'])==83
    assert sum(bool(x['base']) for g in groups for x in g['items'])==52
    assert sum(bool(x) for p in packages for x in p['now'])==1021
    payload = json.dumps({'groups':groups,'packages':packages},ensure_ascii=False,separators=(',',':'))
    page = (src/'packages.html').read_text('utf-8-sig').replace('@@PACKAGES@@',payload.replace('<',r'\u003c'))
    (src.parent/'消费包对照.html').write_text(page,encoding='utf-8')
    return page
