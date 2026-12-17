import sqlite3,json,os,time,re,sys
from pathlib import Path
BASE=Path.home()/'.agent-weave-desktop'
D=BASE/'monitor'
D.mkdir(parents=True,exist_ok=True,mode=0o700)
T3=Path(os.environ.get('T3CODE_HOME',Path.home()/'.agent-weave-desktop/t3'))

if D.name=='v2':D=D.parent
P='orchestration_v2_projection_'
def db():
    return sqlite3.connect((T3/'userdata/statev2.sqlite').resolve().as_uri()+'?mode=ro',uri=True,timeout=1)
def load(path,default):
    try:return json.loads((D/path).read_text())
    except FileNotFoundError:return default
def save(path,obj):
    tmp=D/(path+str(os.getpid())+'.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False));tmp.replace(D/path)
