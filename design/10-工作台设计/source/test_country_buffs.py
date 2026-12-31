"""Run python -B -X utf8 source/test_country_buffs.py to check the national presets."""
import math
import sqlite3
import unittest
from pathlib import Path

from country_buffs import country_buffs


class CountryBuffsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(__file__).resolve().parents[2] / '07-结构化数据/设定库.sqlite3'
        conn = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)
        try:
            cls.objects = {k + ':' + i: {'n': n} for k, i, n in conn.execute(
                "SELECT kind,id,name FROM entry WHERE layer IN ('原版','Tech & Res') ORDER BY rowid")}
            cls.presets = country_buffs(conn, cls.objects)
        finally:
            conn.close()
        cls.buffs = {b['id']: b for b in cls.presets}

    def test_validation(self):
        self.assertEqual(len(self.presets), len(self.buffs))
        self.assertEqual(len(self.buffs), 296)
        for b in self.presets:
            self.assertTrue(b['source'] and b['name'] and b['effects'])
            for e in b['effects']:
                self.assertTrue(e['scope'] == 'all' or e['scope'] in self.objects)
                self.assertIn(e['metric'], ('tp', 'input', 'output'))
                if e['metric'] != 'tp':
                    self.assertIn(e['good'], self.objects)
                self.assertTrue(e['value'] and math.isfinite(e['value']))

    def test_country_only(self):
        for uid in ('ztr_ex_tailings_cleanup', 'ztr_ex_mining_enclave', 'ztr_ex_water_to_fields',
                    'nuclear_weapon_site', 'decree_encourage_resource_industry', 'law_colonial_exploitation',
                    'amendment_restricted_colonial_outsourcing', 'meticulous'):
            self.assertNotIn(uid, self.buffs)
        self.assertEqual(self.buffs['identity_continental_confederation']['effects'],
                         [dict(metric='tp', scope='all', value=5)])
        self.assertEqual(self.buffs['ztr_ex_scrap_drive']['effects'],
                         [dict(metric='input', scope='all', good='goods:iron', value=-5)])
        self.assertEqual(self.buffs['law_data_privacy_basic']['effects'][0],
                         dict(metric='output', scope='all', good='goods:raw_data', value=-15))

    def test_exclusion(self):
        for a, b in [('law_basic_protection', 'law_active_restoration'),
                     ('principle_transport_2', 'principle_transport_3'),
                     ('imf_joint_venture_modifier', 'imf_nationalization_modifier')]:
            self.assertEqual(self.buffs[a]['group'], self.buffs[b]['group'])

    def test_overlays(self):
        standard = self.buffs['company_standard_oil']['effects']
        self.assertFalse(any(e['scope'] == 'buildings:building_railway' for e in standard))
        self.assertIn(dict(metric='tp', scope='buildings:building_iron_mine', value=10),
                      self.buffs['company_lkab']['effects'])
        self.assertIn(dict(metric='tp', scope='building_groups:bg_mining', value=10),
                      self.buffs['law_extraction_economy']['effects'])


if __name__ == '__main__':
    unittest.main()
