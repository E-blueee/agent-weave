import { useAuth } from "@clerk/expo";
import { useIsFocused } from "@react-navigation/native";
import IconStarFilled from "@tabler/icons-react-native/IconStarFilled";
import * as Application from "expo-application";
import * as SecureStore from "expo-secure-store";
import { useLocale } from "gt-react-native";
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Alert, AppState, Linking, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { useAndroidWorkspaceRoot } from "../layout/workspace/AndroidWorkspaceTabsProvider";
import { projectPage } from "./Releases";

const seenKey = "agent_weave.star.lastBuild";
const optedOutKey = "agent_weave.star.dismissed";
let suppressed = false;
let shownBuild: string | null = null;

function silencePrompts() {
  suppressed = true;
  void SecureStore.setItemAsync(optedOutKey, "1").catch(() => {});
}

export function StarLink({ onOpen }: { onOpen?: () => void }) {
  const zh = useLocale().startsWith("zh");
  const open = async () => {
    try {
      await Linking.openURL(projectPage);
      silencePrompts();
      onOpen?.();
    } catch {
      Alert.alert(zh ? "请在浏览器打开项目主页" : "Open the project in a browser", projectPage);
    }
  };
  return (
    <Pressable accessibilityRole="link" onPress={() => void open()}
      className={onOpen ? "flex-1 rounded-xl px-2 py-3" : "rounded-xl bg-subtle px-3 py-3"}
      style={onOpen ? { backgroundColor: "#2454d8" } : undefined}>
      <Text className="text-center text-base font-t3-medium text-primary"
        style={onOpen ? { color: "#fff" } : undefined}>
        {onOpen ? (zh ? "立即前往" : "Open GitHub") : (zh ? "☆  去 GitHub 点个 Star" : "☆  Star on GitHub")}
      </Text>
    </Pressable>
  );
}

// Headers and workspace tabs live outside the settings list. Blur their common
// parent while the prompt is visible. Android renders Modal in a separate window.
const SetBackdrop = createContext<(active: boolean) => void>(() => {});

export function NavigationBackdrop({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  return (
    <SetBackdrop.Provider value={setActive}>
      <View className="flex-1" collapsable={false}
        importantForAccessibility={active ? "no-hide-descendants" : "auto"}
        style={active && Number(Platform.Version) >= 31 ? { filter: [{ blur: 5 }] } : undefined}>
        {children}
      </View>
    </SetBackdrop.Provider>
  );
}

// Only mounted by the account-enabled Settings list. The list can stay mounted
// behind login, another settings page or an inactive workspace tab.
export function SettingsStarPrompt({ children }: { children: ReactNode }) {
  const zh = useLocale().startsWith("zh");
  const focused = useIsFocused();
  const root = useAndroidWorkspaceRoot();
  const { isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: true });
  const eligible = Platform.OS === "android" && focused && isLoaded && isSignedIn === true
    && (!root || (root.settingsOpen && root.settingsPage === null));
  const [shown, setShown] = useState(false);
  const visible = eligible && shown;
  const close = () => setShown(false);
  const setBackdrop = useContext(SetBackdrop);

  useLayoutEffect(() => {
    if (!visible) return;
    setBackdrop(true);
    return () => setBackdrop(false);
  }, [visible, setBackdrop]);

  useEffect(() => {
    const build = Application.nativeBuildVersion;
    if (!eligible || !build || suppressed || shownBuild === build) return;
    let sequence = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      const ticket = ++sequence;
      clearTimeout(timer);
      if (AppState.currentState !== "active") { setShown(false); return; }
      // Let the transition back from sign-in settle before showing a dialog.
      timer = setTimeout(async () => {
        try {
          const [seen, optedOut] = await Promise.all([
            SecureStore.getItemAsync(seenKey), SecureStore.getItemAsync(optedOutKey),
          ]);
          if (ticket !== sequence || AppState.currentState !== "active" || suppressed ||
              shownBuild === build || optedOut || Number(seen) >= Number(build)) return;
          shownBuild = build;
          setShown(true);
          await SecureStore.setItemAsync(seenKey, build);
        } catch { /* A storage failure must never block Settings. */ }
      }, 600);
    };
    const subscription = AppState.addEventListener("change", sync);
    sync();
    return () => { sequence++; clearTimeout(timer); subscription.remove(); setShown(false); };
  }, [eligible]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setShown(false), 5000);
    return () => clearTimeout(timer);
  }, [visible]);

  return <>
    {children}
    {visible && (
      <Modal transparent statusBarTranslucent navigationBarTranslucent
        onRequestClose={close} visible>
        <View className="flex-1 items-center justify-center px-6">
          <Pressable accessibilityRole="button" accessibilityLabel={zh ? "关闭" : "Close"}
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(12,19,34,0.36)" }]}
            onPress={close} />
          <View accessibilityViewIsModal style={{ elevation: 12 }}
            className="w-full max-w-[350px] items-center rounded-[24px] bg-grouped-card p-5">
            <View className="mb-3 h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: "#fff1ca" }}>
              <IconStarFilled size={26} color="#e99a0b" />
            </View>
            <Text accessibilityRole="header" className="text-center text-xl font-t3-medium text-foreground">
              {zh ? "喜欢 Agent Weave 吗？" : "Enjoying Agent Weave?"}
            </Text>
            <Text className="mt-2 text-center text-base text-foreground-muted">
              {zh ? "如果觉得好用，欢迎在 GitHub 上给我们点个 Star！" : "If it helps you, give us a star on GitHub!"}
            </Text>
            <View className="mt-5 w-full flex-row items-center gap-3">
              <Pressable accessibilityRole="button" className="flex-1 rounded-xl bg-subtle px-2 py-3"
                onPress={() => { silencePrompts(); close(); }}>
                <Text className="text-center text-base font-t3-medium text-foreground">
                  {zh ? "不再提醒" : "Don’t ask again"}
                </Text>
              </Pressable>
              <StarLink onOpen={close} />
            </View>
          </View>
        </View>
      </Modal>
    )}
  </>;
}
