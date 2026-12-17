"""One local pipe per desktop. Context-only processes have no background work."""
import json, os, sys, threading
from pathlib import Path
base = Path.home()/'.agent-weave-desktop'
root = base/'memory'
if root.is_symlink() or base.is_symlink():
    raise SystemExit('Refusing symlinked state')
root.mkdir(parents=True, exist_ok=True, mode=0o700)
os.environ['AW_DB'] = str(Path(os.environ['T3CODE_HOME'])/'userdata/statev2.sqlite')
import memoryd as service

def main():
    once = sys.argv[1:] == ['context']
    if once:
        if not (root/'memory.sqlite').is_file():
            print('{}')
            return
    else:
        service.init()
        threading.Thread(target=service.periodic, daemon=True).start()
        import quotas
        if quotas.sources():
            threading.Thread(target=quotas.poll,daemon=True).start()
        try:
            import monitor
            if monitor.configured():
                threading.Thread(target=monitor.run,daemon=True).start()
        except Exception:
            print('Monitor configuration unavailable',file=sys.stderr)
    for line in sys.stdin:
        try:
            req=json.loads(line)
            if once and req.get('op')!='context':
                raise ValueError('Expected context')
            answer=service.dispatch(req)
        except (ValueError,KeyError) as e:
            answer={'error':str(e)[:100]}
        except Exception:
            answer={'error':'Local service unavailable'}
        print(json.dumps(answer,allow_nan=False),flush=True)
        if once: break

if __name__=='__main__':main()
