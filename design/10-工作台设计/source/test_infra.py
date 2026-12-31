"""Run from the workbench with python -B -X utf8 source/test_infra.py."""
import json
import sqlite3
import subprocess
import unittest
from collections import Counter
from pathlib import Path

from infra import prepare_infra, FIXED, STAFFED, USAGE, CARS

SRC = Path(__file__).resolve().parent
DB = SRC.parent.parent / '07-结构化数据' / '设定库.sqlite3'


class Infrastructure(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        conn = sqlite3.connect(DB.as_uri()+'?mode=ro', uri=True)
        try:
            cls.objects = {
                kind+':'+key: {'v': {}}
                for kind,key in conn.execute("select kind,id from entry where layer in ('原版','Tech & Res')")
            }
            cls.config = prepare_infra(conn, cls.objects)
        finally:
            conn.close()

    def test_sources(self):
        self.assertEqual(self.config['unit'], 100000)
        self.assertEqual(Counter(rec['infraSource'] for rec in self.objects.values() if 'infraSource' in rec),
                         {'reference':32, 'unknown':10, 'mod':3})
        for group,val in {'staple_crops':1, 'water_farms':2, 'arts':0.5,
                          'uranium_mining':2, 'hydroponic_farms':1.5,
                          'opera':1, 'ship_construction':2, 'subsistence_agriculture':0,
                          'private_infrastructure':0, 'technology':1, 'financial_districts':.1}.items():
            self.assertEqual(self.objects['building_groups:bg_'+group]['v'][USAGE], val)
        self.assertEqual(self.objects['state_regions:STATE_ZEALAND']['infraTerrain'], [20, 0])
        self.assertEqual(self.objects['state_regions:STATE_ALASKA']['infraTerrain'], [0, -20])

    def test_replacement(self):
        pm = lambda key: self.objects['production_methods:pm_'+key]['v']
        self.assertEqual(pm('early_trains'), {STAFFED:20})
        self.assertEqual(pm('industrial_port'), {STAFFED:5})
        self.assertEqual(pm('steam_trains'), {STAFFED:25,FIXED:5})
        self.assertEqual(pm('logistics_hubs_building_railway'), {STAFFED:10,FIXED:20,CARS:.3})
        self.assertEqual(sum(k.startswith('production_methods:') and bool(x['v'])
                             for k,x in self.objects.items()), 28)

    def test_math(self):
        objects = {k:v for k,v in self.objects.items() if v['v'] or 'infraTerrain' in v}
        for key,fx in json.loads((SRC/'tech_effects.json').read_text('utf-8-sig')).items():
            if any('infrastructure' in f.get('key','') for f in fx):
                objects['technologies:'+key]={'fx':fx}
        data = json.dumps([self.config,objects],ensure_ascii=False)
        js = (SRC/'infra.js').read_text('utf-8-sig') + r"""
const assert=require('node:assert/strict');
const [infraConfig,objects]=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const get=k=>objects[k]||{};
const out=k=>[['所属建筑组','building_groups:bg_'+k]];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' / '+b);
const entry=(levels,staff,...keys)=>({levels,methods:keys.map(x=>'production_methods:pm_'+x),
 actual:{jobs:1000, workers:staff*1000}});
const s={pop:500000,infraBase:3,buffs:[]};
const result={tech:new Set(['technologies:urbanization','technologies:paved_roads']),
 goods:new Map([['goods:automobiles',{household:10,consumed:155,buy:165}]]),
 entries:new Map([
  ['mining',entry(4,0.5)],
  ['staple_crops',entry(5,1)],
  ['hydroponic_farms',entry(5,1)],
  ['construction',entry(2,1)],
  ['service',entry(3,1,'gas_streetlights')],
  ['private_infrastructure',entry(2,.5,'steam_trains','logistics_hubs_building_railway')]
 ])};
const original=structuredClone(result);
let r=calculateInfrastructure(s,result);
close(r.used,8+5+7.5+4);
close(r.buildings,3+2*(5+25*.5+20+10*.5));
close(r.population,10);
close(r.cars,(.25+.3)*10);
close(r.supply,3+10+88+5.5);
close(r.balance,r.supply-r.used);
close(r.access,1);
assert.equal(r.unknownCount,1);
assert.deepEqual(original,result);
const mods={...s,pop:9000000,infraPct:-10,infraRegion:'state_regions:STATE_ZEALAND',
 buffs:['principle_transport_3','principle_construction_1','company_putilov_company','company_general_motors']};
r=calculateInfrastructure(mods,result);
close(r.used,8+5+7.5+1);
close(r.popCap,40*1.33);
close(r.population,r.popCap);
close(r.multiplier,-5);
close(r.supply,(3+20+40*1.33+88+7)*.95);
const bare={...result,tech:new Set(),entries:new Map([['mining',entry(10,.01)]])};
r=calculateInfrastructure(s,bare);
close(r.supply,3);close(r.used,20);close(r.access,3/20);
r=calculateInfrastructure({...s,infraBase:0},{...bare,entries:new Map()});
close(r.supply,0);close(r.access,1);
objects['building_groups:bg_mining'].v['每级基础设施使用量']=.7;
close(calculateInfrastructure(s,bare).used,7);
"""
        subprocess.run(['node','-e',js],input=data,encoding='utf8',check=True)


if __name__=='__main__':
    unittest.main()
