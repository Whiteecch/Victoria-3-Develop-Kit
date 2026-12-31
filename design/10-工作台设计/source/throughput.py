"""Read PM throughput from both source formats. Values used by the editor are percentage points."""
from collections import defaultdict
from decimal import Decimal
import json
import re

SCOPE={'building_modifiers':'building','state_modifiers':'state','country_modifiers':'country'}
ORIGINAL={'州':'state','国':'country','建筑':'building'}
TARGET={'':'','铁路建筑':'building_railway','政府行政机构建筑':'building_government_administration'}

def block_items(block):
    for part in (block if isinstance(block,list) else [block]):
        if isinstance(part,dict):
            yield from part.items()

def extract(conn):
    by_id=defaultdict(list)
    def register(i,scope,target,val):
        # Preserve the distinction between local, regional and nationwide effects.
        pct=float(Decimal(str(val))*100)
        by_id[i].append((scope,'buildings:'+target if target else '',pct))
    for i,layer,op,s in conn.execute("""select id,layer,operation,fields from entry
        where kind='production_methods' and layer in ('原版','Tech & Res')
        order by case layer when '原版' then 0 else 1 end, rowid"""):
        d=json.loads(s)
        if layer=='原版':
            # Both the ledger and its output summary may mention an effect. Read it once.
            for part in d['台账_1.15.3'].get('effects','').split('；'):
                if '吞吐量' not in part: continue
                m=re.fullmatch(r'\[(州|国|建筑)\]\s*(.*?)吞吐量\s*([+-]?[\d.]+)(%?)',part.strip())
                if not m or m[2] not in TARGET: raise ValueError((i,part))
                register(i,ORIGINAL[m[1]],TARGET[m[2]],Decimal(m[3])/(100 if m[4] else 1))
            continue
        if op in ('REPLACE','REPLACE_OR_CREATE','定义'):by_id.pop(i,None)
        for scope,code in SCOPE.items():
            for scale,mods in block_items(d.get(scope)):
                for key,value in block_items(mods):
                    if 'throughput' not in key: continue
                    m=re.fullmatch(r'building(?:_(.+))?_throughput_add',key)
                    if not m or scale!='unscaled' or not isinstance(value,(int,float)):
                        raise ValueError(('未识别吞吐量',i,scope,scale,key,value))
                    register(i,code,'building_'+m[1] if m[1] else '',value)
    result={}
    for i,entries in by_id.items():
        if len(entries)!=1: raise ValueError(('多个吞吐量修正，需按范围分别处理',i,entries))
        area,target,pct=entries[0]
        result['production_methods:'+i]={'tp':pct,'tpScope':area,'tpTarget':target}
    return result

