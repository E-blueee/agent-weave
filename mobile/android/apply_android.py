from pathlib import Path
import hashlib,sys,json
base=Path(__file__).resolve().parent
app=Path(sys.argv[1]).resolve()/'apps/mobile'
cache=app.parent.parent.parent/'update'/'overlay-originals'
cache.mkdir(exist_ok=True,parents=True)
stamp=cache/'hashes.json'
seen=json.loads(stamp.read_text()) if stamp.exists() else {}
edits={}
def text(p):return (base/p).read_text()
def edit(file,pattern=None):
    p=(app/file).resolve()
    if app.parent.parent not in p.parents:raise ValueError(file)
    key=p.name
    orig=cache/key
    if p.is_file():
        digest=hashlib.sha256(p.read_bytes()).hexdigest()
        if digest!=seen.get(key) and digest!=pattern:raise ValueError('Recheck '+file)
        if digest==pattern and not orig.exists():orig.write_bytes(p.read_bytes())
    elif pattern:raise ValueError(file)
    if pattern and hashlib.sha256(orig.read_bytes()).hexdigest()!=pattern:raise ValueError(key)
    return p,orig.read_text() if pattern else ''
def insert(s,anchor,addition):
    if s.count(anchor)!=1:raise ValueError(anchor)
    return s.replace(anchor,addition+anchor)
main="android/app/src/main/"
kt=main+"java/com/t3tools/t3code/preview/"
p,s=edit('android/app/build.gradle','d64b1296563ae2cde6f3fb55d1d572e1c783d3f3ad22fa904934f048198461b5')
edits[p]=s.replace('versionCode 1\n','versionCode 10\n').replace('versionName "2.5.0"','versionName "2.5.0-p10"')+text('chrome.gradle')+"""
// Metro follows workspace imports. Gradle's default JS inputs stop at apps/mobile.
def personalSharedSources = fileTree(new File(rootDir, "../../../packages")) {
    include "client-runtime/src/**/*.ts", "contracts/src/**/*.ts"
}
tasks.configureEach { task ->
    if (task.name.startsWith("createBundle") && task.name.endsWith("JsAndAssets")) {
        task.inputs.files(personalSharedSources).withPropertyName("personalSharedSources")
            .withPathSensitivity(PathSensitivity.RELATIVE)
    }
}
"""
p,s=edit(main+'AndroidManifest.xml','9856ac9548a76129e121462773893035d9bee1c75366523fbfe2a30fea452642')
s=insert(s,'  <queries>','  <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>\n')
s=s.replace('<queries>','<queries>\n    <package android:name="com.android.chrome"/>')
edits[p]=insert(s,'  </application>','''    <provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.personal.updates" android:exported="false" android:grantUriPermissions="true">
      <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/personal_updates"/>
    </provider>
''')
edits[edit(main+'res/xml/personal_updates.xml')[0]]='<paths><cache-path name="updates" path="personal-update/"/></paths>\n'
p,s=edit(kt+'MainApplication.kt','cc1c9e5cef2079929a0240f395ab7062f29e3f4f08786c978c531a2791e73479')
edits[p]=insert(s,'          // Packages that cannot','          add(PersonalPackage())\n')
for name in ['TpBrowser.kt','PersonalUpdater.kt','DeckManager.kt','DeckView.java']:edits[edit(kt+name)[0]]=text(name)
from pptx_routes import apply_routes
from pptx_assets import stage_assets
apply_routes(edit,edits)
edits[edit("src/features/files/PptxPreview.tsx")[0]]=text("PptxPreview.tsx")
for name in ["viewer.html","viewer.js"]:
    edits[edit(main+"assets/t3slides/"+name)[0]]=text(name)
p,s=edit('node_modules/@clerk/expo-native-components/android/src/main/java/expo/modules/clerk/ClerkAuthViewModule.kt','aba2e37c7163f885128751517dd797d0a5abfe946a59830877754e0fca46dbfe')
edits[p]=insert(s,'    AuthView(\n',text('rate.kt.inc'))+text('notice.kt.inc')
settings="src/features/settings/"
p,s=edit(settings+"SettingsAboutRouteScreen.tsx","207a502b0e90ccbbe15b558bcc713950e21e8779a0c2bf5b168185114d3ea146")
s=s.replace('const version = Constants.expoConfig?.version', 'const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version')
edits[p]='import { PersonalUpdate } from "./PersonalUpdate";\n'+insert(s,"        <AppSettingsSection />","        <PersonalUpdate />\n")
edits[edit(settings+"PersonalUpdate.tsx")[0]]=text("PersonalUpdate.tsx")
edits[edit(settings+"UpdateTransfer.ts")[0]]=text("UpdateTransfer.ts")
# Only the disposable mobile workspace uses these timings. Keep the normal
# long-outage ladder, approval prompts and auth/handshake timeouts intact.
p,s=edit("../../packages/client-runtime/src/state/steadyShells.ts","2a383b1b23c5fb785014e5ffeedd359820e4bcd670f1d2e4a7adb1568ff74f20")
edits[p]=s.replace("RELEASE_WINDOW_MS = 3_000","RELEASE_WINDOW_MS = 300").replace("TRAILING_WINDOW_MS = 5_000","TRAILING_WINDOW_MS = 750")
p,s=edit("../../packages/client-runtime/src/connection/supervisor.ts","1cadafcce3d86ba917683b2259e1c319851d159ced17fcd9ef215705dd577092")
edits[p]=insert(s,"  const ceiling = Math.min(RETRY_MAX_DELAY_MS,", """  if (failureCount === 0) return Math.round(350 + random * 350);
  if (failureCount === 1) return Math.round(900 + random * 900);
""")
# A failed or half-restored connection may have no usable retry time. The
# original diagnosis must still explain that failure and render other hosts.
p,s=edit("../../packages/client-runtime/src/connection/diagnosis.ts","30132ad94db0914ac4caaeeb8bc079f7693a6daa19ea6804da0547f2da8da651")
edits[p]=s.replace("input.state.retryAt === null", """input.state.retryAt === null ||
    !Number.isFinite(input.state.retryAt) ||
    !Number.isFinite(new Date(input.state.retryAt).getTime())""")
features = "src/features/"
for filename,digest in [
    ("threads/use-thread-list-v2-shelf-preferences.ts","7027e447bc2884d6af3ad22293cbda3edbd2621986e26c113d79441cb7a393f2"),
    ("settings/ThreadSettingsSections.tsx","8c60419b0503e783434ced42c615ba002ab443bba6f64e6a070444c1d09181c2"),
]:
    p,s=edit(features+filename,digest)
    if s.count("boringSidebarEnabled === true")!=1:raise ValueError(filename)
    edits[p]=s.replace("boringSidebarEnabled === true","boringSidebarEnabled !== false")
# Project folders replace the Working section in the upstream layout. Keep
# the saved preference so switching back to list view restores it.
s=edits[p].replace("import { T, useGT, msg, useMessages }", "import { T, useGT, msg, useMessages, useLocale }")
s=insert(s,"  const workingShelfEnabled =", """  const zh = useLocale().startsWith("zh");
  const grouped = AsyncResult.isSuccess(preferences) && preferences.value.boringSidebarEnabled !== false;
""")
edits[p]=s.replace("value={workingShelfEnabled}", """value={!grouped && workingShelfEnabled}
          disabled={grouped || !AsyncResult.isSuccess(preferences)}
          subtitle={grouped ? (zh ? "仅在列表视图生效，可在聊天页右上角切换" : "List view only. Switch views in the Chats filter.") : ""}""")
p,s=edit(features+"home/HomeScreen.tsx","dda356cb7a21bf0e6a6f6d500bfad1a0b0213d41751ce9169ef87e8cc3bed4b0")
edits[p]=s.replace('const listHeader = Platform.OS === "ios" ? undefined : <HomeTopContentSpacer />;', 'const listHeader = Platform.OS === "ios" || props.environments.length > 0 ? undefined : <HomeTopContentSpacer />;')
edits[edit(features+"home/ProjectViewSwitch.tsx")[0]]=text("ProjectViewSwitch.tsx")
s=insert(edits[p],'  if (!hasAnyThreads) {',"""  const deviceSwitch = Platform.OS === "android" && !selectionMode ? (
    <DeviceSwitch environments={props.environments} selected={props.selectedEnvironmentId}
      folders={hasSearchQuery ? null : threadListV2Layout.projectFolders}
      onSelect={(id) => {
        openSwipeableRef.current?.close();
        props.onEnvironmentChange(id);
        void listRef.current?.scrollToOffset({offset:0,animated:false});
      }} />
  ) : null;

""")
for header in ['        <ScreenContent surface={sidebarSurface ? "drawer" : "screen"}>',
               '        <ScreenContent surface="screen">','      <ScreenContent surface="screen">']:
    anchor="\n"+header+"\n"
    if s.count(anchor)!=1: raise ValueError(header)
    s=s.replace(anchor,anchor+"          {deviceSwitch}\n")
edits[p]='import { DeviceSwitch } from "./DeviceSwitch";\n'+s
edits[edit(features+"home/DeviceSwitch.tsx")[0]]=text("DeviceSwitch.tsx")
p,s=edit(features+"threads/ThreadNavigationSidebar.tsx","20a79a6ae7310ce0192bc4add06b38678e4d43ea827ef9da2c6852408a03abd9")
edits[p]='import { DeviceSwitch } from "../home/DeviceSwitch";\n'+insert(s,'        {listItems.length === 0 ? (',"""        {!selectionMode ? (
          <DeviceSwitch environments={environments} selected={options.selectedEnvironmentId}
            folders={props.searchQuery.trim() ? null : threadListV2Layout.projectFolders}
            onSelect={(id) => {
              setSelectedEnvironmentId(id);
              void listRef.current?.scrollToOffset({offset:0,animated:false});
            }} />
        ) : null}
""")
p,s=edit(features+"home/home-list-options.ts","aa54a3ecb277c6bf8ffa003f13f137715d582fa0c0746ef5df8b8c1e3dcbc044")
edits[p]=s.replace("updateOptions({ selectedEnvironmentId: value });",
    "if (value !== options.selectedEnvironmentId) updateOptions({ selectedEnvironmentId: value, selectedProjectKey: null });")
p,s=edit(features+"layout/workspace/WorkspaceListHeader.android.tsx","f09080b17748f34de2928685ab719d010cde2bd6c495ca6c708f9eb4b232687a")
s=insert(s,"  const gt = useGT();","  const projectViewAction = useProjectViewAction();\n")
edits[p]='import { useProjectViewAction } from "../../home/ProjectViewSwitch";\n'+insert(s,"                  ...props.filter.items,", "                  projectViewAction,\n")
for key,source in list(edits.items()):
    if key.name in ("HomeScreen.tsx","ThreadNavigationSidebar.tsx"):
        listing="props.environments" if key.name=="HomeScreen.tsx" else "environments"
        edits[key]=insert(source,"onToggleShowAll: toggleProjectFolderShowAll,", "devices: "+listing+",\n          ")
p,s=edit(features+"threads/thread-list-v2-items.tsx","790967cc684db9c7253bb6edeabca49803fb02c52d68d2ab399a6ad8eca8d5d1")
s='import { projectDeviceName, type Device } from "../home/DeviceSwitch";\nimport { useLocale as useDeviceLocale } from "gt-react-native";\n'+s
s=insert(s,"  readonly targetProject?: EnvironmentProject | undefined;", "  readonly devices?: readonly Device[] | undefined;\n")
s=insert(s,"  const project = scope.representative;", """  const zhDevice = useDeviceLocale().startsWith("zh");
  const deviceLabel = Platform.OS === "android" ? projectDeviceName(props.devices,scope.projectRefs,zhDevice) : null;
""")
s=insert(s,"        {props.dot ? (", """        {deviceLabel ? (
          <View className="rounded-md bg-subtle px-1.5 py-0.5">
            <Text className={cn("text-xs",mutedText)} numberOfLines={1}>{deviceLabel}</Text>
          </View>
        ) : null}
""")
s=insert(s,"  readonly item: ThreadListV2ProjectFolderListItem | ThreadListV2ProjectFolderMoreListItem;", "  readonly devices?: readonly Device[] | undefined;\n")
edits[p]=insert(s,"      collapsed={input.item.collapsed}", "      devices={input.devices}\n")
stage_assets(app)
for p,s in edits.items():
    p.parent.mkdir(parents=True,exist_ok=True)
    if not p.exists() or p.read_text()!=s:
        temp=p.with_name(p.name+'.tp-stage')
        with temp.open('x') as file:file.write(s)
        temp.replace(p)
    seen[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
stamp.write_text(json.dumps(seen))
