"""Fetch pinned public datasets into a temporary directory and rerun local training.
Run with Python 3.12 and Node 24 after installing ml/requirements.txt."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import subprocess,sys,shutil
root=Path(__file__).resolve().parents[1]
def run(*args):subprocess.run(args,cwd=root,check=True)
with TemporaryDirectory() as directory:
 for name,repo,sha in [('CloudIR','hoangtnm/CloudIR-Bench','4296dd5e10a04b49c5ac93a5964fbff703771c0c'),('NAB','numenta/NAB','ea702d75cc2258d9d7dd35ca8e5e2539d71f3140')]:
  if len(sys.argv)>1:
   shutil.copyfile(Path(sys.argv[1])/(name+'.zip'),Path(directory)/(name+'.zip'))
   continue
  with urlopen('https://codeload.github.com/'+repo+'/zip/'+sha,timeout=120) as r,open(Path(directory)/(name+'.zip'),'wb') as w:
   shutil.copyfileobj(r,w)
 run(sys.executable,'ml/prepare.py',directory,directory)
 run('node','ml/train.js')
 run('node','ml/train-real.js',directory)
 run(sys.executable,'ml/fit-router.py',directory)
 run('node','ml/features.js',directory)
 run(sys.executable,'ml/train-metrics.py',directory)
 run('node','ml/calibrate.js',directory)
 run('node','ml/adaptive.js',directory)
 run('node','build.js')
 for test in ['run','stream','real','review']:run('node','tests/'+test+'.js')
