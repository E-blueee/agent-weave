import { useLocale } from "gt-react-native";
import { useEffect, useState } from "react";
import { Pressable, requireNativeComponent, View, type ViewProps } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { useContentBottomInset, useContentTopInset } from "../../components/ui/useBarInset";
import { downloadAttachmentForPreview } from "../../lib/attachmentDownload";
import { uuidv4 } from "../../lib/uuid";
import { FilePreviewLoading } from "./FilePreviewFeedback";

const Slides = requireNativeComponent<ViewProps & {documentUri:string}>("PersonalSlides");
const mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

async function prepare(uri:string, signal:AbortSignal) {
  const url=uri.split("#",1)[0]!;
  if (/^https?:/i.test(url)) {
    return downloadAttachmentForPreview({url,attachment:{name:"preview.pptx",mimeType},signal});
  }
  if (!/^(file|content):/.test(url)) throw Error("Unknown attachment location");
  const { Directory, File, Paths }=await import("expo-file-system");
  if (signal.aborted) return null;
  const dir=new Directory(Paths.cache,"t3-attachment-downloads","slides-"+uuidv4());
  dir.create({intermediates:true});
  const target=new File(dir,"preview.pptx");
  const dispose=()=>{ if(dir.exists) dir.delete(); };
  try {
    await new File(url).copy(target);
    return {uri:target.uri,dispose};
  } catch (err) { dispose(); throw err; }
}

function Deck({uri,zh,name}:{uri:string;zh:boolean;name:string}) {
  const [local,setLocal]=useState<string|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    let cached:{dispose:()=>void}|null=null;
    void prepare(uri,abort.signal).then(file=>{
      if(abort.signal.aborted) { file?.dispose(); return; }
      if(!file) { setFailed(true); return; }
      cached=file;
      setLocal(file.uri);
    }).catch(()=>{ if(!abort.signal.aborted) setFailed(true); });
    return ()=>{abort.abort();cached?.dispose();};
  },[uri,attempt]);
  if(failed) return <View className="flex-1 items-center justify-center gap-4 px-6">
    <Text className="text-foreground-muted">{zh?"未能下载演示文稿，请检查电脑连接或重新打开文件。":"Download failed. Check your connection or reopen this file."}</Text>
    <Pressable onPress={()=>{setFailed(false);retry(n=>n+1)}} hitSlop={10}>
      <Text className="text-primary">{zh?"重试":"Retry"}</Text>
    </Pressable>
  </View>;
  if(!local) return <FilePreviewLoading message={zh?"正在读取演示文稿…":"Loading presentation…"}/>;
  return <Slides accessibilityLabel={name} style={{flex:1}} documentUri={local+(zh?"#zh":"#en")}/>;
}

export function PptxPreview({uri,name,inline}:{uri:string|null;name:string;inline?:boolean}) {
  const zh=useLocale().startsWith("zh");
  const top=useContentTopInset(), bottom=useContentBottomInset();
  return <View className="flex-1 bg-sheet" style={inline?{paddingTop:top,paddingBottom:bottom}:undefined}>
    {uri?<Deck key={uri} uri={uri} name={name} zh={zh}/>:<FilePreviewLoading message={zh?"正在获取演示文稿…":"Opening presentation…"}/>}
  </View>;
}
