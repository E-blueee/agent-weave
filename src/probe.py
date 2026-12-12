"""Replay ordinary and handoff T3 start routes, no providers, in a disposable home."""

import hashlib, json, struct, subprocess, shutil, os
from pathlib import Path
import sys, tempfile, time, sqlite3, re
from contextlib import closing
from core import P

app = Path(sys.argv[1]).resolve()


def bundle(prefix):
    with app.open("rb") as f:
        _, _, _, n = struct.unpack("<4I", f.read(16))
        d = json.loads(f.read(n))
        for key in ("apps", "server", "dist"):
            d = d["files"][key]
        return "apps/server/dist/" + next(
            k for k in d["files"] if k.startswith(prefix + "-") and k.endswith(".mjs")
        )


def extract(path):
    with app.open("rb") as source:
        _, size, _, n = struct.unpack("<4I", source.read(16))
        item = json.loads(source.read(n))
        for k in path.split("/"):
            item = item["files"][k]
        source.seek(8 + size + int(item["offset"]))
        data = source.read(item["size"])
        assert hashlib.sha256(data).hexdigest() == item["integrity"]["hash"]
        return data.decode()


js = extract(bundle("runtimeLayer"))


def part(start, end):
    i = js.index(start)
    return js[i : js.index(end, i)]


route = part("Rt=Ct", ";return f.startRootRun")
make = part(
    "makeDeliverySession=", ",v=z(`orchestrationV2.providerTurnStart.settleBeforeStart"
)
inline = part("withInlineContext=", ",zQ=z(`orchestrationV2.deliverContextHandoffs")
block = part(
    "It=z(`ProviderTurnStartService.startWithHandoffs",
    ",Lt=z(`ProviderTurnStartService.recoverLostNativeSession",
)
hook = js[js.index("async function localProjectMemoryCall") :]
script = (
    """
import {run,Fs as vc,Hl as kc,Qs as Ol,Ul as $l,Wc as L,_c as z,kc as W,lu as K,ql as kf,ul as $f} from './schema.mjs';
const MAKE,INLINE;
HOOK
const times=[],ok=x=>W(function*(){return x});
async function send(agent,idx,Ct,Je=false,ge=false,Ze=false) {
 const Xe=Je?'/compact':'验证与优化',n={nativeThreadRef:{nativeId:agent},providerInstanceId:agent},S={id:agent+idx};
 let output, Mt=[], Nt=false;
 const accept=input=>{output=input;return ok(null)};
 const ze={startTurn:accept,compactThread:accept,resumeTurn:accept},Ge=Ct?[{}]:[],nt='',me=undefined;
 const Ft={providerThread:n,retryHandoff:{handoffs:[],attachments:[]}},Pt={withPermits:()=>x=>x};
 const De=()=>ok(true),jt=()=>K,Xu=()=>ok(null),j=()=>x=>x;
 const zQ=()=>ok({inlineHandoffs:[],context:Ct?'past':'',delivered:K});
 const BLOCK,ROUTE;
 const input={threadId:'t',runId:S.id,providerThread:n,message:{text:Xe,attachments:[{id:'pic'}]},nativeThreadHasTurns:idx!==1,modelSelection:{instanceId:agent}};
 const t=performance.now();
 await run(Rt[Je?'compactThread':ge?'resumeTurn':'startTurn'](input));
 times.push(performance.now()-t);
 const msg=output.message;
 if(!msg.text.endsWith(Xe)||msg.attachments[0].id!=='pic'||input.message.text!==Xe||msg.text.slice(output.inlineContextLength??0)!==Xe)throw Error('original changed');
 if(Ct&&!msg.text.startsWith('past'))throw Error('handoff lost');
 return msg.text.includes('本地共享记忆')||msg.text.includes('[Local memory');
}
if(!await send('codex',1,false))throw Error('plain route bypassed memory');
for(let i=2;i<=31;i++)if(await send('codex',i,false))throw Error('duplicate');
if(!await send('qoder-cn-cli',1,true))throw Error('handoff route missed memory');
if(await send('qoder-cn-cli',2,false))throw Error('cross-agent duplicate');
if(await send('codex',32,false,true)||await send('codex',33,false,false,true))throw Error('command or resume');
const sorted=times.slice(1,31).sort((a,b)=>a-b);
console.log('PASS ordinary, 30 continuations, agent switch, attachments, compact, resume; local p50/p95 (ms)',sorted[14].toFixed(2),sorted[28].toFixed(2))
""".replace("MAKE", make)
    .replace("INLINE", inline)
    .replace("BLOCK", block)
    .replace("ROUTE", route)
    .replace("HOOK", hook)
)
with tempfile.TemporaryDirectory(prefix="t3-verify-") as d:
    home = Path(d)
    svc = home / ".agent-weave/service"
    svc.mkdir(parents=True)
    for filename in ["core.py", "engine.py", "memoryd.py"]:
        shutil.copyfile(filename, svc / filename)
    (home / "schema.mjs").write_text(
        extract(bundle("Schema")) + "\nexport {qu as run};\n"
    )
    runtime = bundle("rolldown-runtime")
    (home / Path(runtime).name).write_text(extract(runtime))
    (home / "test.mjs").write_text(script)
    env = dict(os.environ, HOME=d, AW_DB=d + "/fake.sqlite")
    with closing(sqlite3.connect(env["AW_DB"])) as db:
        db.executescript(f"""
  create table projection_projects(project_id,title,workspace_root,deleted_at,archived_at);
  create table {P}threads(thread_id,project_id,title,deleted_at);
  create table {P}runs(run_id,thread_id,provider_instance_id,ordinal,completed_at,status,payload_json);
  create table {P}turn_items(thread_id,run_id,type,status,updated_at,payload_json);
  create table {P}messages(thread_id,run_id,message_id,role,streaming,created_at,updated_at,payload_json);
  insert into {P}threads values('t','A','A',null);
  """)
        db.execute("insert into projection_projects values('A','A',?,null,null)", (d,))
        for agent in ["codex", "qoder-cn-cli"]:
            for n in range(1, 34):
                db.execute(
                    f"insert into {P}runs values(?,'t',?,?,null,'running','{{}}')",
                    (agent + str(n), agent, n),
                )
        db.commit()
    subprocess.run(
        [
            sys.executable,
            "-c",
            "from memoryd import *;init();\nwith session(True) as c:put(c,'settings',json.dumps(dict(inject=True)));record(c,'','规则','Synthetic shared note','fixture','test',pin=1)",
        ],
        cwd=svc,
        env=env,
        check=True,
    )
    proc = subprocess.Popen([sys.executable, "memoryd.py"], cwd=svc, env=env)
    try:
        for _ in range(120):
            if (svc.parent / "service.sock").exists():
                break
            time.sleep(0.03)
        result = subprocess.run(
            ["node", "test.mjs"], cwd=home, env=env, stderr=subprocess.PIPE, text=True
        )
        if result.returncode:
            sys.exit("\n".join(s[:220] for s in result.stderr.splitlines()[:8]))
        with closing(sqlite3.connect(str(svc.parent / "memory.sqlite"))) as c:
            assert c.execute("select count(*),sum(tokens>0) from usage").fetchone() == (
                33,
                2,
            )
    finally:
        proc.terminate()
        proc.wait(timeout=4)
