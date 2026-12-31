"""公开快照复建。使用数据来源清单，先验证，再写到新目录。"""
from pathlib import Path
from urllib.request import Request,urlopen
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import argparse,sys,json,subprocess
here=Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('cache',type=Path);p.add_argument('output',type=Path)
p.add_argument('--fetch',action='store_true',help='下载清单中缺失的公开输入')
a=p.parse_args()
manifest=json.loads((here.parent/'01-资料与边界/数据来源清单.json').read_text('utf8'))
def retrieve(item):
 name,obj=item
 path=(a.cache/name).resolve()
 if not path.is_relative_to(a.cache.resolve()):raise ValueError(name)
 if path.exists():content=path.read_bytes()
 elif a.fetch and obj['url'].startswith('https://raw.githubusercontent.com/'):
  with urlopen(Request(obj['url'],headers={'User-Agent':'VIX3-rebuild'}),timeout=60) as f:content=f.read()
 else:raise FileNotFoundError(path)
 if sha256(content).hexdigest()!=obj['sha256']:raise ValueError('内容指纹不匹配 '+name)
 if not path.exists():
  path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(content)
with ThreadPoolExecutor(4) as pool:list(pool.map(retrieve,manifest.items()))
if a.output.exists() and any(a.output.iterdir()):sys.exit('为保留现有快照，请指定新的输出目录。')
a.output.mkdir(parents=True,exist_ok=True)
base=a.cache/'base';mod=a.cache/'mod';extra=a.cache/'extra';out=a.output/'06-专项表'
def run(script,*args):subprocess.run([sys.executable,'-B','-X','utf8',here/(script+'.py'),*args],check=True)
run('vanilla_world',base,out/'原版世界')
run('resource_detail',mod,out/'资源变化')
run('research_detail',mod,out/'专利与研究')
run('build',base,mod,extra,a.output)
run('base_inventory',base,a.output)
run('views',a.output)
# 复用不随数据变化的说明。手写说明只对应原清单。
for d in ['README.md','01-资料与边界','02-策划器方案','05-叠加核对','06-专项表','07-结构化数据']:
 source=here.parent/d
 for path in ([source] if source.is_file() else list(source.glob('*.md'))+list(source.glob('*.json'))):
  dest=a.output/path.relative_to(here.parent)
  if not dest.exists():dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(path.read_bytes())
for q in here.iterdir():
 if q.suffix in ('.py','.md','.html','.json'):
  dest=a.output/here.name/q.name;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(q.read_bytes())
