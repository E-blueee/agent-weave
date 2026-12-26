"""Replay synthetic T3 events on either engine, always with disposable databases."""
import json
import os
from pathlib import Path
import shutil
import sqlite3
import sys
import tempfile


def check():
    import core
    import engine

    assert Path(os.environ["HOME"]) in core.ROOT.parents
    core.ROOT.mkdir(parents=True,exist_ok=True)
    core.init()
    c = core.connect(core.ROOT / "memory.sqlite")
    core.put(c, "since", "2020")
    core.put(c, "settings", json.dumps(dict(language="zh-CN", record=True, organize=True)))
    c.execute("insert into projects values('demo','p','Demo','/','Demo','映射','正常','[]',0)")
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    prefix = core.P
    db.executescript(f"""
        create table {prefix}threads(thread_id,project_id,deleted_at);
        create table {prefix}runs(thread_id,run_id,provider_instance_id,ordinal,completed_at,status,payload_json);
        create table {prefix}messages(run_id,message_id,role,streaming,created_at,updated_at,payload_json);
        create table {prefix}turn_items(run_id,type,payload_json);
        insert into {prefix}threads values('one','p',null),('two','p',null);
    """)

    def send(i, answer, files=(), thread="one", question="验证采样策略", status="completed"):
        rid = f"run:thread:{thread}:ordinal:{i}"
        db.execute(f"insert into {prefix}runs values(?,?,?,?,?,?,?)",
                   (thread,rid,"demo",i,str(3000+i),status,json.dumps(dict(userMessageId=rid))))
        for role,text in (("user",question),("assistant",answer)):
            db.execute(f"insert into {prefix}messages values(?,?,?,0,1,'2020',?)",
                       (rid,rid if role=="user" else rid+"a",role,json.dumps(dict(text=text,creationSource="web"))))
        db.execute(f"insert into {prefix}turn_items values(?,'file_change',?)",
                   (rid,json.dumps(dict(changes=[dict(path=f) for f in files]))))
        engine.auto(c,db)
        assert not engine.auto(c,db)
        return rid

    def active(thread="one"):
        return core.rows(c,"select * from notes where kind='当前任务' and state='有效' and source like ?",
                         "T3 · run:thread:"+thread+":ordinal:%")

    answer = "已保存摘要文件。\n实测结果为开发集准确率 91.27%。\n下一步补充独立测试。"
    send(1,answer,["a.py","a.py"])
    initial, = active()
    send(2,"",["empty.py"])
    if "--baseline" in sys.argv:
        print("baseline replaced useful progress:",initial["id"]!=active()[0]["id"])
        return
    assert "91.27" in initial["body"] and "下一步" in initial["body"]
    assert initial["body"].count("a.py")==1
    for n,reply in enumerate(["已完成。","已更新 summary.md。","测试结果预计准确率 99.8%。","> 实测结果准确率 99.8%。",
                              "~~~\n已完成修改。\n~~~","已完成密码检查。","已更新了吗？"],3):
        send(n,reply,["b.py"])
        assert active()==[initial], n
    send(10,answer,["a.py"],thread="two")
    assert len(active("two"))==1
    send(11,"已完成接口验证。",status="running")
    assert active()==[initial]
    rid=send(12,"已保存摘要。\n根因是索引维度不一致导致解码失败。\n下一步统一维度。")
    assert "索引维度" in active()[0]["body"] and len(active())==1
    db.execute(f"update {prefix}runs set status='rolled_back' where run_id=?",(rid,))
    engine.auto(c,db)
    assert active()[0]["id"]==initial["id"]
    send(13,"项目约定：最终采用分层抽样策略。",question="我同意，就按分层抽样策略。")
    current,=active()
    assert "分层抽样" in current["body"]
    core.change(c,dict(id=current["id"],rev=current["rev"],body="手工校正后的有效进度"))
    send(14,"已完成单元测试并提交结果。")
    assert len(active())==2 and any("手工校正" in x["body"] for x in active())
    send(15,"下一步复核校准集准确率。",thread="two")
    assert "跟进" in active("two")[0]["body"]
    assert not any("99.8" in r[0] for r in c.execute("select body from notes"))
    assert not engine.TurnProgress.summary(["Finished"],["demo.py"],core.safe,True)
    assert "Next" in engine.TurnProgress.summary(["Next step: verify the test split."],[],core.safe,True)
    assert engine.TurnProgress.file_only(dict(body="涉及文件 · x.md",pin=0,rev=1,origin="r:job"))
    print("PASS qualified progress, follow-up, evidence, redaction, isolation, manual edit and rewind")
    if len(sys.argv)==1:
        rule="逐章检查原文，保留文件格式。"
        rid=send(20,"",question=rule+"（把这一条加入项目记忆中）")
        item,=core.rows(c,"select * from notes where kind='规则'")
        assert item['body']==rule and item['pid']=='demo' and item['pin'] and not item['share']
        assert item['state']=='有效' and item['agent']=='用户'
        assert item['id'] in [r['id'] for r in engine.matches(c,'demo','检查原文')]
        assert not engine.matches(c,'elsewhere','检查原文')
        send(21,"",question="请把"+rule+"写入项目记忆")
        assert c.execute("select count(*) from notes where kind='规则'").fetchone()[0]==1
        for i,q in enumerate(["请把这一条加入项目记忆中","请不要把这条加入项目记忆","记住上次讨论了吗？",
                              "记入项目记忆：密码是测试值","示例：“把这一条加入项目记忆中”","解释项目记忆的作用"],22):
            send(i,"",question=q)
        assert c.execute("select count(*) from notes where kind='规则'").fetchone()[0]==1
        db.execute(f"update {prefix}runs set status='rolled_back' where run_id=?",(rid,))
        engine.auto(c,db)
        assert item['id'] not in [r['id'] for r in engine.matches(c,'demo','检查原文')]
        assert core.one(c,"select state from notes where id=?",item['id'])['state']=='归档'
        for text,scope,body in [
            ("记住：先复核目录","demo","先复核目录"),
            ("写入项目记忆：所有项目采用同一格式","demo","所有项目采用同一格式"),
            ("先复核目录，请把这条加入项目记忆里。","demo","先复核目录"),
            ("Please remember that tests run offline","demo","tests run offline"),
            ("记住全局默认使用中文","","全局默认使用中文"),
        ]:
            assert engine.memory_request(text,'demo')==(scope,body)
        print("PASS project memory requests, scope, deduplication, sensitive text and rollback")
    db.close()
    c.close()


if __name__=="__main__":
    root = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory() as d:
        os.environ.update(HOME=d, USERPROFILE=d, AW_DB=d+"/fake.sqlite")
        if len(sys.argv)>1:
            service=Path(d)/"fixture-service"
            service.mkdir(parents=True)
            for name in ("core.py","smart.py","engine.py"):
                shutil.copyfile(Path(sys.argv[1])/name,service/name)
            sys.path.insert(0,str(service))
        else:
            from common.bundle import copy_services
            from common.targets import target
            service=Path(d)/"services"
            copy_services(service,target())
            sys.path.insert(0,str(service))
        check()
