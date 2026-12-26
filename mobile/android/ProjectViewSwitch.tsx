import { useLocale } from "gt-react-native";
import { Pressable } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { useThreadListV2ShelfPreferences } from "../threads/use-thread-list-v2-shelf-preferences";
import { saveMobilePreferences } from "../../state/preferences";
import { useAtomCommand } from "../../state/use-atom-command";

export type Group = { readonly key: string; readonly collapsed: boolean };

export function useProjectViewAction() {
  const zh = useLocale().startsWith("zh");
  const {loaded,boringSidebarEnabled: grouped} = useThreadListV2ShelfPreferences();
  const save = useAtomCommand(saveMobilePreferences);
  return {
    id: "personal-project-view",
    title: grouped ? (zh ? "切换到列表" : "Switch to list") : (zh ? "按项目查看" : "Group by project"),
    icon: grouped ? "list.bullet" : "folder",
    disabled: !loaded,
    onPress: () => { if (loaded) void save({boringSidebarEnabled: !grouped}); },
  };
}

export function ProjectFolderToggle(props: {
  readonly folders?: readonly Group[] | null | undefined;
}) {
  const zh = useLocale().startsWith("zh");
  const save = useAtomCommand(saveMobilePreferences);
  const folders = props.folders ?? [];
  if (folders.length === 0) return null;
  const expand = folders.every((folder) => folder.collapsed);
  const toggleFolders = () => {
    void save({
      transform: (current) => {
        // Preserve choices on other machines and outside the current filter.
        const keys = new Set(current.threadListCollapsedProjectFolders ?? []);
        for (const folder of folders) {
          if (expand) keys.delete(folder.key);
          else keys.add(folder.key);
        }
        return { threadListCollapsedProjectFolders: [...keys] };
      },
    });
  };
  return (
    <Pressable accessibilityRole="button" onPress={toggleFolders}
      className="px-3 py-3 mr-1" style={({pressed}) => ({opacity: pressed ? 0.6 : 1})}>
      <Text className="text-sm font-t3-medium text-primary">
        {expand ? (zh ? "全部展开" : "Expand all") : (zh ? "全部收起" : "Collapse all")}
      </Text>
    </Pressable>
  );
}
