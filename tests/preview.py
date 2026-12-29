"""Offline preview-only tests. Dependencies live outside the checkout."""
import json
import os
from pathlib import Path
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
cfg=json.loads((root/'versions.json').read_text())
# test_release.py validates the live Android manifest and compatibility fixtures.
assert cfg['desktopChannels']==['main','dev']
assert (root/'common/protocol/mobile/server.mjs').is_file()
subprocess.run([sys.executable, '-B', 'tests/word_worker.py'], check=True, cwd=root)
for test in ('test_curve_history.py','test_mobile_experiments.py','test_ddp_monitor.py','tests/update.py','tests/update_panel.py','mobile/android/test_delta.py','mobile/android/test_release.py'):
    subprocess.run([sys.executable,'-B',test],check=True,cwd=root)
for test,dep in [('tests/word_engine',None),('tests/word_windows',None),('tests/update_ipc',None),
                 ('test_mobile_quota',None),('test_monitor_window',None),
                 ('test_native_integration','JSDOM'),('test_curve_history','JSDOM'),
                 ('mobile/android/test_session','TS'),('mobile/android/test_star','TS'),('mobile/android/test_releases','TS'),
                 ('mobile/android/test_update_transfer','TS'),('mobile/android/test_project_view','TS'),
                 ('mobile/android/test_pptx','JSDOM')]:
    subprocess.run(['node',test+'.cjs']+([os.environ[dep]] if dep else []),check=True,cwd=root)
if os.environ.get('AW_MOBILE_TREE'):
    subprocess.run(['node','mobile/android/test_integration.cjs',os.environ['TS'],
                    os.environ['AW_MOBILE_TREE']],cwd=root,check=True)
    subprocess.run(['node','mobile/android/test_session_runtime.cjs',os.environ['AW_MOBILE_TREE']],
                   cwd=root,check=True)
