"""Dock only a just-created extension window with a per-launch UUID in its title."""
from Xlib import X,Xatom,display,error,protocol
import sys,os,select,time,uuid,json

def attach(x,host,nonce):
 root=x.screen().root
 marker=('T3 Project Chat '+str(uuid.UUID(nonce))).encode()
 name=x.intern_atom('_NET_WM_NAME');clients=x.intern_atom('_NET_CLIENT_LIST')
 def find():
  prop=root.get_full_property(clients,Xatom.WINDOW)
  windows=[x.create_resource_object('window',int(n)) for n in prop.value] if prop else root.query_tree().children
  for w in windows:
   try:
    title=w.get_full_property(name,X.AnyPropertyType)
    if not title or not bytes(title.value).startswith(marker):continue
    if not any('chrome' in s.lower() or 'chromium' in s.lower() for s in (w.get_wm_class() or ())):continue
    return w
   except error.XError:pass
 end=time.monotonic()+8
 while time.monotonic()<end:
  w=find()
  if w:break
  time.sleep(.09)
 else:raise RuntimeError('window not found')
 # Let the WM release its decoration before docking this specific popup.
 w.change_save_set(X.SetModeInsert)
 w.unmap();x.sync()
 end=time.monotonic()+.9
 while w.query_tree().parent.id!=root.id and time.monotonic()<end:time.sleep(.03)
 w.change_attributes(override_redirect=1,event_mask=X.EnterWindowMask|X.LeaveWindowMask|X.StructureNotifyMask)
 w.reparent(host,0,0);x.sync()
 if w.query_tree().parent.id!=host.id:raise RuntimeError('window not attached')
 return w

def run():
 hostid=int(sys.argv[1])
 x=display.Display();host=x.create_resource_object('window',hostid)
 host.get_geometry()
 w=attach(x,host,sys.argv[2])
 mapped=False;box=None
 def resize():
  if not box:return
  left,top,width,height=box
  size=host.get_geometry()
  left=max(0,min(left,size.width-1));top=max(0,min(top,size.height-1))
  w.configure(x=left,y=top,width=max(1,min(width,size.width-left)),height=max(1,min(height,size.height-top)),stack_mode=X.Above)
  x.flush()
 def focus(a,b):
  try:
   if getattr(x.get_input_focus().focus,'id',0)==a.id and b.get_attributes().map_state==X.IsViewable:
    b.set_input_focus(X.RevertToParent,X.CurrentTime);x.flush()
  except error.XError:pass
 data=b''
 try:
  while True:
   while x.pending_events():
    ev=x.next_event()
    if ev.type==X.DestroyNotify:return
    if ev.type==X.EnterNotify:focus(host,w)
    if ev.type==X.LeaveNotify and ev.detail!=X.NotifyInferior:focus(w,host)
    if ev.type==X.ConfigureNotify and box and (ev.x,ev.y,ev.width,ev.height)!=tuple(box):
     if ev.width>host.get_geometry().width or ev.x!=box[0] or ev.y!=box[1]:resize()
   ready,_,_=select.select([0,x.fileno()],[],[],1)
   if 0 not in ready:continue
   packet=os.read(0,8192)
   if not packet:return
   data+=packet
   while b'\n' in data:
    row,data=data.split(b'\n',1);box=list(map(int,json.loads(row)))
    resize()
    if not mapped:
     w.map();x.sync();mapped=True
     if w.query_tree().parent.id!=hostid:raise RuntimeError()
     print('ready',flush=True)
 finally:
  try:
   if w.query_tree().parent.id==host.id:
    w.unmap();w.reparent(x.screen().root,50,50);w.change_attributes(override_redirect=0);w.change_save_set(X.SetModeDelete);w.map();x.sync()
  except error.XError:pass
  x.close()
if __name__=='__main__':run()
