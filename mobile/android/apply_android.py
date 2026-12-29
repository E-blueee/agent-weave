from pathlib import Path
import hashlib,sys,json
from release import SOURCE_ASSET, android_spec, source_stamp
spec=android_spec()
base=Path(__file__).resolve().parent
app=Path(sys.argv[1]).resolve()/'apps/mobile'
cache=app.parent.parent.parent/'update'/'overlay-originals'
cache.mkdir(exist_ok=True,parents=True)
stamp=cache/'hashes.json'
seen=json.loads(stamp.read_text()) if stamp.exists() else {}
edits={}
def text(p):return (base/p).read_text()
def cache_key(p):
    # Leave v26 basenames intact for existing overlay caches. The pre-v26
    # fallbacks use the same filenames but have different contents.
    return 'mipmap-anydpi-'+p.name if p.parent.name=='mipmap-anydpi' else p.name
def edit(file,pattern=None):
    p=(app/file).resolve()
    if app.parent.parent not in p.parents:raise ValueError(file)
    key=cache_key(p)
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
# Make SoLoader use the installed native library directory even when Android
# translates ARM64 on an x86_64 host. Keep the single ARM64 distribution.
if s.count("useLegacyPackaging enableLegacyPackaging.toBoolean()")!=1:raise ValueError('JNI packaging drift')
s=s.replace("useLegacyPackaging enableLegacyPackaging.toBoolean()", "useLegacyPackaging true")
edits[p]=s.replace('versionCode 1\n',f'versionCode {spec["build"]}\n').replace('versionName "2.5.0"',f'versionName "{spec["version"]}"')+text('chrome.gradle')+"""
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
s=insert(s,'  <queries>', '  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE"/>\n')
s=insert(s,'  </application>','''    <service android:name=".SessionService" android:exported="false" android:stopWithTask="true" android:foregroundServiceType="specialUse">
      <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Keep an active user-paired remote coding session connected while switching apps"/>
    </service>
''')
s=s.replace('<queries>','<queries>\n    <package android:name="com.android.chrome"/>')
edits[p]=insert(s,'  </application>','''    <provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.personal.updates" android:exported="false" android:grantUriPermissions="true">
      <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/personal_updates"/>
    </provider>
''')
edits[edit(main+'res/xml/personal_updates.xml')[0]]='<paths><cache-path name="updates" path="personal-update/"/></paths>\n'
p,s=edit(kt+'MainApplication.kt','cc1c9e5cef2079929a0240f395ab7062f29e3f4f08786c978c531a2791e73479')
edits[p]=insert(s,'          // Packages that cannot','          add(PersonalPackage())\n')
for name in ['SessionService.kt','TpBrowser.kt','PersonalUpdater.kt','ApkDelta.kt','DeckManager.kt','DeckView.java']:edits[edit(kt+name)[0]]=text(name)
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
p,s=edit('app.config.ts','621bff188bb818f69f62bade4a0a5bbf44db99ce68d08231da45b65bca64706f')
s=s.replace('appName: "T3 Code Preview"','appName: "AgentWeave"')
edits[p]=s.replace('version: repoEnv.T3CODE_MOBILE_VERSION ?? "2.5.0"',f'version: "{spec["version"]}"')
p,s=edit(main+'res/values/strings.xml','ddcc6432b6ebbf0723b6dec8e1c8b8265b3ff75feb744f5c85b6321636f2ac13')
edits[p]=s.replace('>T3 Code Preview<','>AgentWeave<')
p,s=edit(main+'res/drawable/splashscreen_logo.xml','a6cdccd1e1f2660a42a4fa72e61fbf9d58acbd809050cdda8e73d56104f96799')
# Restore Expo's transparent drawable. Omitting it can bring back the launcher icon.
edits[p]=s
edits[edit(main+'res/values/weave_icon_colors.xml')[0]]='<resources><color name="weave_icon_background">#0D1133</color></resources>\n'
for kind,digest in [('ic_launcher','4695650219221a8a70d9aa16e683ddfc6587c52ebb465aa43508c94bc9fd6d34'),
                    ('shortcut_icon','acd814ce04376a44cdf9680108d008442258f98447bd29748d8c3a76b89aa97d')]:
    for suffix in ('','_round'):
        name=kind+suffix+'.xml'
        p,_=edit(main+'res/mipmap-anydpi/'+name)
        edits[p]='<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/weave_logo" android:gravity="fill"/>\n'
        p,_=edit(main+'res/mipmap-anydpi-v26/'+name,digest)
        # Fit the edge-to-edge mark into the center 72 of the 108 dp layer.
        edits[p]='''<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/weave_icon_background"/>
    <foreground><inset android:drawable="@drawable/weave_logo" android:inset="16.66%"/></foreground>
</adaptive-icon>
'''
icons=base.parents[1]/'common/icons'
drawables=app/main/'res/drawable-nodpi'
icon=(icons/'512.png').read_bytes()
images={drawables/'weave_logo.png': icon, app/'src/components/weave-logo.png': icon}
edits[edit(main+'res/drawable/weave_status.xml')[0]]=text('weave_status.xml')
edits[edit(main+'assets/agent-weave-LICENSE.txt')[0]]=(base.parents[1]/'LICENSE').read_text()
edits[edit(main+SOURCE_ASSET)[0]]=source_stamp()+'\n'
edits[edit(settings+"SessionKeeper.tsx")[0]]=text('SessionKeeper.tsx')
edits[edit(settings+"StarPrompt.tsx")[0]]=text("StarPrompt.tsx")
edits[edit(settings+"Releases.ts")[0]]=text('Releases.ts')
p,s=edit('src/App.tsx','3d8f6059fe83bc6c41f4952295c711d23a5615c1667cc5ebed410d549241118e')
# Android reads duration for its native fade. Keep the first themed frame guard,
# but let the home list populate after it appears.
s=insert(s,'void SplashScreen.preventAutoHideAsync()', '''if (Platform.OS === "android") {
  SplashScreen.setOptions({ duration: 0, fade: false });
}
''')
s=s.replace('const [waitEnded, setWaitEnded] = useState(false);',
            'const [waitEnded, setWaitEnded] = useState(Platform.OS === "android");')
s=insert(s,'    const timer = setTimeout(() => setWaitEnded(true), SPLASH_WAIT_MS);',
         '    if (Platform.OS === "android") return;\n')
s=insert(s,'import { AppState, Platform, StatusBar }','import { SessionKeeper } from "./features/settings/SessionKeeper";\nimport { NavigationBackdrop } from "./features/settings/StarPrompt";\n')
start=s.index('                <Navigation\n')
end=s.index('                <Dialog.Host />',start)
navigation=''.join('  '+line for line in s[start:end].splitlines(True))
s=s[:start]+'                <NavigationBackdrop>\n'+navigation+'                </NavigationBackdrop>\n'+s[end:]
edits[p]=insert(s,'      <SplashScreenCoordinator />','      <SessionKeeper />\n')
p,s=edit(settings+"SettingsRouteScreen.tsx","026f299dd5d1250968bad343544b7ada75c266a88932e93dcd4c483db01c1dd0")
start=s.index("function ConfiguredSettingsRouteScreen()")
end=s.index("function LocalSettingsRouteScreen()",start)
configured=s[start:end]
configured=insert(configured,"    <SettingsList\n","    <SettingsStarPrompt>\n")
configured=insert(configured,"  );\n}","    </SettingsStarPrompt>\n")
edits[p]='import { SettingsStarPrompt } from "./StarPrompt";\n'+s[:start]+configured+s[end:]
# Only the disposable mobile workspace uses these timings. Keep the normal
# long-outage ladder, approval prompts and auth/handshake timeouts intact.
p,s=edit("../../packages/client-runtime/src/state/steadyShells.ts","2a383b1b23c5fb785014e5ffeedd359820e4bcd670f1d2e4a7adb1568ff74f20")
edits[p]=s.replace("RELEASE_WINDOW_MS = 3_000","RELEASE_WINDOW_MS = 300").replace("TRAILING_WINDOW_MS = 5_000","TRAILING_WINDOW_MS = 750")
p,s=edit("src/connection/app-state-wakeups.ts","63fa30a2e86e0075767006714c4402cc30ecb55964a0bd670624aec8931c6241")
edits[p]=s+"\nexport const keptSessions = new Set<string>();\n"
p,s=edit("src/connection/platform.ts","531aac001b8b08f1aa5d65c570efb0ff4a6c1b8e69e40c937f658b68454d6899")
s=s.replace("import { mobileApplicationActiveWakeup }", "import { keptSessions, mobileApplicationActiveWakeup }")
edits[p]=insert(s,"  changes: Stream.mergeAll(", "  keepsSession: (id) => keptSessions.has(id),\n")
p,s=edit("../../packages/client-runtime/src/connection/wakeups.ts","06f4bd6d8fdd90b94a7114420dd255c0a13e33d14b67043b949000583548d2a4")
edits[p]=insert(s,"    readonly changes: Stream.Stream<ConnectionWakeup>;", "    readonly keepsSession?: (id: string) => boolean;\n")
p,s=edit("../../packages/client-runtime/src/connection/supervisor.ts","1cadafcce3d86ba917683b2259e1c319851d159ced17fcd9ef215705dd577092")
# Keep the mobile probe (including confirmedResumes and subscription ordering).
# Only an enrolled Android session bypasses the speculative 150 ms dial and
# the 500 ms HTTP shortcut. Network changes, close and manual retry still win.
s=insert(s, "  // The primary environment served this client",
         "  const keepsSession = () => wakeups.keepsSession?.(target.environmentId) === true;\n")
s=s.replace('          if (next.reason === "application-active-long") {',
            '          if (next.reason === "application-active-long" && !keepsSession()) {')
s=insert(s, "  const answersQuickly = ", """  const keptResume = (signal: ConnectedLeaseSignal) =>
    isMobileResume(signal) && keepsSession();

""")
s=insert(s, '        if (next.reason === "application-active") {',
         '        if (keptResume(next)) return "6 seconds";\n')
s=s.replace("if (isForegroundProbe(signal)) return;", "if (isForegroundProbe(signal) || keptResume(signal)) return;")
s=s.replace("if (!isMobileResume(signal)) return;", "if (!isMobileResume(signal) || keptResume(signal)) return;")
# Only the supervisor retries. Its normal backoff owns online failures, and
# an offline report that missed a network change cannot park a session forever.
park="        yield* setState(offlineState(currentIntent, generation, failureCount + 1, latestFailure));\n"
if s.count(park)!=1:raise ValueError(park)
s=s.replace(park,park+"""        if (keepsSession() && latestFailure?.reason !== "approval-pending" &&
            latestFailure?._tag !== "ConnectionBlockedError") {
          const wake = yield* waitForSignal.pipe(Effect.timeoutOption("60 seconds"));
          if (keepsSession() && (Option.isNone(wake) || wake.value)) {
            yield* Ref.set(resetRetryState, true);
          }
          continue;
        }
""")
s=s.replace('return LONG_RESUME_PROBE_TIMEOUT;', 'return answersQuickly(routeKind) ? QUICK_CONNECTION_PROBE_TIMEOUT : "6 seconds";')
s=s.replace('const LONG_RESUME_PROBE_TIMEOUT = "1500 millis";','')
# The Android runtime can supply jitter outside [0,1). An unchecked sample
# produced a 1.8e21 ms first-loss wait on ARM64. Bound both the displayed
# deadline and the actual sleep, including the first loss and initial pairing.
if s.count("yield* Random.next")!=3:raise ValueError("Review retry jitter")
s=s.replace("yield* Random.next","yield* retryJitter")
s=insert(s,"function retryDelayMs(", """const retryJitter = Random.next.pipe(
  Effect.map((sample) => sample >= 0 && sample < 1 ? sample : 0.5),
);

""")
s=s.replace("      const delayMs = awaitingApproval", "      const scheduledDelay = awaitingApproval")
s=insert(s,"      pendingRetry = Option.map(attemptSpan,", """      const maximum = keepsSession() && error.reason !== "approval-pending" ? 30_000 : RETRY_MAX_DELAY_MS;
      const delayMs = Number.isFinite(scheduledDelay) && scheduledDelay > 0
        ? Math.min(scheduledDelay, maximum)
        : RETRY_BASE_DELAY_MS;
""")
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
s=insert(s.replace('title="T3 Code"','title="AgentWeave"'),"  const gt = useGT();","  const projectViewAction = useProjectViewAction();\n")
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
from folder_order import apply_folder_order
apply_folder_order(edit, edits)
# The chat header uses a separate wordmark and the onboarding screen uses
# Metro assets. Keep internal deep links, app id and relay names unchanged.
p,_=edit('src/components/brandAssets.ts','b680d74930bf476fff56c69db42fbf7c0cf158ae6a777fee4f45c99bd10b29f0')
edits[p]='export const T3_CODE_BRAND_MARK_SOURCE = require("./weave-logo.png");\n'
p,s=edit('src/components/CompactBrandTitle.tsx','7611dd15cb0f65d440d020a5b9a761813c11ca42ac5468d7c704c96030f0c7a5')
s=s.replace('import { T3Wordmark } from "./T3Wordmark";','import { Image } from "expo-image";\nimport { T3_CODE_BRAND_MARK_SOURCE } from "./brandAssets";')
s=s.replace('<T3Wordmark colorClassName="accent-icon" height={Math.round(15 * scale)} />',
            '<Image source={T3_CODE_BRAND_MARK_SOURCE} style={{width:26*scale,height:26*scale,borderRadius:6*scale}} />')
s=s.replace('WORDMARK_SUFFIX = "Code"','WORDMARK_SUFFIX = "AgentWeave"').replace('fontSize: 21 * scale','fontSize: 17 * scale')
edits[p]=s.replace('T3 Code, Threads','AgentWeave, Threads').replace('resolveMobileStageLabel(Constants.expoConfig?.extra?.appVariant)','Platform.OS === "android" ? null : resolveMobileStageLabel(Constants.expoConfig?.extra?.appVariant)')
for file,digest in [
    ('src/components/BrandMark.tsx','90cc49f15b5b2eff89465e2b177475b1ec0b92b602fe6be7579a47a084ff6aad'),
    ('src/features/home/HomeRouteScreen.tsx','98ea786566f202c02e610aa39a40b5990aa78438e00b6d157a748f4f135ee318'),
    ('src/features/layout/workspace/ListSearchToolbar.android.tsx','1053500c2abe8a5e59981f96104082e800abaa3417df5ac1a1606aca3fe48efc'),
    ('src/features/layout/workspace/WorkspaceRootScreen.tsx','9d95ae2106a7078c18490011ba73044aa55094d43b8d50b4d7ac1ea9d7f41413'),
]:
    p,s=edit(file,digest)
    edits[p]=s.replace("T3 Code","AgentWeave")
stage_assets(app)
# A disposable tree previously built for p16 can still contain its generated PNG.
old_splash=drawables/'weave_splash.png'
if old_splash.exists():
    if old_splash.is_symlink() or old_splash.resolve().parent != drawables or old_splash.read_bytes()!=(icons/'splash.png').read_bytes():
        raise ValueError('Unexpected splash asset in Android build tree')
    old_splash.unlink()
for p,data in images.items():
    p.parent.mkdir(parents=True,exist_ok=True)
    if not p.exists() or p.read_bytes()!=data:p.write_bytes(data)
for p,s in edits.items():
    p.parent.mkdir(parents=True,exist_ok=True)
    if not p.exists() or p.read_text()!=s:
        temp=p.with_name(p.name+'.tp-stage')
        with temp.open('x') as file:file.write(s)
        temp.replace(p)
    seen[cache_key(p)]=hashlib.sha256(p.read_bytes()).hexdigest()
stamp.write_text(json.dumps(seen))
