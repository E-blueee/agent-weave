"""Select a compact, evidence-first handoff from safe final-answer sentences."""
import re


class TurnProgress:
    _follow = re.compile(
        r"^(?:下一步|接下来(?:需要|将)|仍需|待完成|当前阻塞|阻塞原因|目前卡在|当前卡在|正在进行|正在运行|仍在运行|验证中|目前正在|next steps?\b|blocked by\b|remaining[: ])", re.I)
    _uncertain = re.compile(
        r"假设|暂未|没有完成|似乎|不代表|不能说明|待确认|如果|假如|示例|例如|预计|可能|建议|打算|尚未|计划|待验证|尚需|未确认|不确定|是否|请确认|还没|未完成|未验证|未经验证|没有证据|无法确认|不能证明|并未|"
        r"\b(?:if|maybe|might|could|proposed|planning|plan|would|will|not yet|unverified|example|expected)\b", re.I)
    _decision = re.compile(
        r"^(?:项目约定|项目决定|技术决策)[：: ]|已确定采用|已决定采用|最终采用|确定采用|决定采用|\b(?:we decided|decision:|adopted)", re.I)
    _cause = re.compile(r"根因|失败原因|报错原因|故障原因|root cause|failed because", re.I)
    _result = re.compile(
        r"实测|评测结果|验证结果|实验结果|测试结果|回放结果|基准测试|对照实验|复测|实验表明|验证结论|\b(?:test results?|benchmark results?|measured|verification results?)\b", re.I)
    _done = re.compile(
        r"已(?:经)?(?:完成|修复|保存|更新|安装|恢复|验证|生成|提交|通过|整理|将|改为|写入|部署|启动|确认|调整|切换|配置|导出|实现|构建|停止|暂停|修改|同步|新增|迁移|重新|把)|完成了|(?:校验|测试|验证)通过|测试完成|已在.{1,20}完成|已经.{0,12}完成|"
        r"\b(?:passed|fixed|implemented|completed|deployed|verified|updated|resolved|installed|stopped)\b", re.I)
    _generic = re.compile(
        r"^(?:好的[，, ]*)?(?:已(?:经)?)?(?:全部|都)?(?:完成|搞定|处理|修复|修改|保存|更新|同步|解决|调整|实现)(?:好了|了|好)?[。.!！ ]*$|^(?:done|all done|completed|fixed)[.! ]*$", re.I)

    @staticmethod
    def sentences(answer, safe):
        fence = None
        for line in answer.splitlines():
            line = line.strip()
            if line.startswith(("```", "~~~")):
                if not fence:
                    fence = line[:3]
                elif line.startswith(fence):
                    fence = None
                continue
            if fence or line.startswith(("#", ">", "|", "[", "<", "【")) or not safe(line):
                continue
            line = re.sub(r"^(?:[-*+] |[0-9]+[.、] *)", "", line.replace("**", "").replace("`", ""))
            for part in re.split(r"(?<=[。！？；])\s*", line):
                if 5 <= len(part) <= 310 and safe(part):
                    yield part.strip()

    @classmethod
    def is_observation(cls, text):
        return not (cls._uncertain.search(text) or cls._follow.search(text)
                    or re.search(r"[?？]|https?://|^(?:请|sudo |ssh |curl |git |/|>|\|)", text, re.I))

    @staticmethod
    def file_only(row):
        # Keep old records searchable, but don't inject a bare file list as progress.
        return (not row["pin"] and row["rev"] == 1 and (row["origin"] or "").endswith(":job")
                and row["body"].startswith("涉及文件 · ") and "\n" not in row["body"])

    @classmethod
    def summary(cls, lines, files, safe, english=False):
        best, priority, follow = "", 0, None
        for line in lines:
            text = " ".join(line.split())
            if not (5 <= len(text) <= 310) or not safe(text) or re.search(r"[?？]", text):
                continue
            if re.search(r"https?://|\b(?:sudo|curl|ssh|chmod) |\.ssh/", text, re.I):
                continue
            if cls._follow.search(text):
                if not follow and len(cls._follow.sub("", text).strip(" ：:，,。.")) >= 4:
                    follow = text
                continue
            if not cls.is_observation(text) or cls._generic.match(text):
                continue
            if re.fullmatch(r"(?:已(?:经)?(?:保存|更新|生成|写入|导出|修改|提交)|updated|saved|modified)[:： ]*[\w./+~-]+\.[a-z0-9]{1,9}[。.]?", text, re.I):
                continue
            if cls._cause.search(text) and re.search(r"导致|由于|造成|引发|确认|是.{4}|because|caused|cause[: ]", text, re.I):
                score = 4
            elif cls._result.search(text) and re.search(r"\d|通过|失败|表明|一致|不变|降低|提高|passed|failed", text, re.I):
                score = 4
            elif cls._decision.search(text) and len(text) >= 10:
                score = 3
            elif cls._done.search(text):
                score = 1
            else:
                continue
            if score > priority:
                best, priority = text, score
        if not best and not follow:
            return ""
        def clip(text, n):
            return text if len(text) <= n else text[:n-1] + "…"
        out = []
        if best:
            out.append(("Progress · " if english else "进展 · ") + clip(best, 108 if follow else 185))
        if follow:
            out.append(("Follow-up · " if english else "跟进 · ") + clip(follow, 84 if best else 164))
        names = list(dict.fromkeys(f for f in files if safe(f) and not re.search(r"[\r\n]", f)))
        if names:
            out.append(("Files · " if english else "涉及文件 · ") + clip(", ".join(names), 116))
        body = "\n".join(out)
        return body if safe(body) else ""

    @staticmethod
    def store(c, pid, rid, agent, body):
        """Only supersede unedited automatic notes in the same conversation."""
        import core
        import json

        origin = rid + ":job"
        if not body or not core.safe(body) or core.one(c, "select 1 from done where key=?", origin):
            return False
        source = "T3 · " + rid
        previous = []
        for row in core.rows(c, """select * from notes where pid=? and kind='当前任务'
                                 and state='有效' and pin=0""", pid):
            if not row["source"].startswith("T3 · ") or row["origin"] != row["source"][5:] + ":job":
                continue
            if row["source"].rsplit(":ordinal:", 1)[0] != source.rsplit(":ordinal:", 1)[0]:
                continue
            if row["rev"] != 1 and core.get(c, "auto-restored:" + row["id"]) != str(row["rev"]):
                continue
            if row["body"] == body:
                return False
            previous.append(row)
        # The general note deduplicator also matches archived and unrelated threads.
        job = core.uid()
        c.execute("insert into notes (id,pid,kind,body,state,pin,share,source,agent,rev,ts,origin) "
                  "values(?,?,'当前任务',?,'有效',0,0,?,?,1,?,?)",
                  (job, pid, body, source, agent, core.now(), origin))
        c.execute("insert into done values(?)", (origin,))
        core.index_note(c, job, body, "有效")
        if previous and core.settings(c)["organize"]:
            prior = []
            for row in previous:
                core.change(c, dict(id=row["id"], rev=row["rev"], state="归档"))
                prior.append(dict(id=row["id"], rev=row["rev"] + 1))
            core.put(c, "replaced:" + job, json.dumps(prior))
        return True
