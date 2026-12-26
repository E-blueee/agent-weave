"""Route slides through the existing authorized asset and attachment paths."""


def apply_routes(edit, edits):
    def patch(name, digest, *changes):
        path, source = edit("src/" + name, digest)
        if path in edits:
            raise ValueError("Overlapping mobile overlay: " + name)
        for old, new, *count in changes:
            if source.count(old) != (count[0] if count else 1):
                raise ValueError("Recheck PowerPoint route: " + name + " / " + old)
            source = source.replace(old, new)
        edits[path] = source

    # Some providers label Office files as ZIP or plain text. Attachment names
    # and workspace paths are literal and can contain '?' and '#'.
    patch("lib/filePreview.ts",
          "d9959e0ada942689af4766ff4ffe44f1617ac123e7fa5126778b2e02fc27cfe4",
          ('import { filePreviewKind }', 'import { filePreviewKind, officePreviewKind }'),
          ("export function isPdfFile(", '''export const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export function isPptxFile(file: {
  readonly name?: string | undefined;
  readonly mimeType?: string | undefined;
}): boolean {
  const name = file.name ?? "";
  const kind = officePreviewKind(file.mimeType ? { name, mimeType: file.mimeType } : { name });
  return kind === "pptx" || (kind === null && name.toLowerCase().endsWith(".pptx"));
}

export function isPdfFile('''))

    # Navigation from the file tree and Markdown workspace links converges here.
    # Force asset preview mode, keeping the text reader and UTF-8 fallback idle.
    patch("features/files/ThreadFilesRouteScreen.tsx",
          "b452052d4afc8fa44a722aef15746e33f8528b508dfc2c9289858013b47b6643",
          ('import { EpubFilePreview }', '''import { isPptxFile, PPTX_MIME } from "../../lib/filePreview";
import { PptxPreview } from "./PptxPreview";
import { EpubFilePreview }'''),
          ('filePreviewKind({ name: path }) === "epub" ||',
           'filePreviewKind({ name: path }) === "epub" ||\n      isPptxFile({ name: path }) ||'),
          ('  const needsAssetUrl =', '''  const isSlides = isPptxFile({ name: props.relativePath });
  const needsAssetUrl =
    isSlides ||'''),
          ('  if (isEpubFile)\n', '''  if (isSlides)
    return <PptxPreview uri={props.previewUri} name={basename(props.relativePath)} inline />;

  if (isEpubFile)
'''),
          ('  const isEpubFile = relativePath !== null && filePreviewKind({ name: relativePath }) === "epub";',
           '''  const isSlides = relativePath !== null && isPptxFile({ name: relativePath });
  const isAssetDocument = isSlides || (relativePath !== null && filePreviewKind({ name: relativePath }) === "epub");'''),
          ('      isEpubFile ||\n', '      isAssetDocument ||\n'),
          ('isAudioFile || isEpubFile', 'isAudioFile || isAssetDocument', 4),
          ('&& !isEpubFile;', '&& !isAssetDocument;'),
          ('    (isImageFile || isVideoFile)\n', '    (isImageFile || isVideoFile || isSlides)\n'),
          ('            mediaMimeTypeFromExtension(relativePath.slice(relativePath.lastIndexOf("."))) ??',
           '            isSlides ? PPTX_MIME : mediaMimeTypeFromExtension(relativePath.slice(relativePath.lastIndexOf("."))) ??'))
    patch("features/files/preload-workspace-file.ts",
          "bafe2423ce01bc6e1f1eb0f0b7feab0c64827b99bb03452f385d5a7c1cb73b35",
          ('import { isVideoPreviewFile }', '''import { isPptxFile } from "../../lib/filePreview";
import { isVideoPreviewFile }'''),
          ('    isWorkspaceBrowserPreviewPath(input.relativePath) ||',
           '    isPptxFile({ name: input.relativePath }) ||\n    isWorkspaceBrowserPreviewPath(input.relativePath) ||'))

    # Preserve ThreadAttachment's lease, retry, sharing, and back navigation.
    patch("lib/attachmentDocument.ts",
          "45a395977784e257e12b3b09fc53e976c8c2230c8be56bb54b42e9a015bbfd7c",
          ('import { filePreviewKind,', 'import { isPptxFile } from "./filePreview";\nimport { filePreviewKind,'),
          ('  const kind =\n    richKind === "epub"', '  const kind = isPptxFile(input) ? "pptx" :\n    richKind === "epub"'))
    patch("features/files/AttachmentDocumentBody.tsx",
          "7925d782ad583d7063bcdc7e4ea1da8a24a0e951bf0b5b507486dd96159aaa47",
          ('if (kind === "video" || kind === "unsupported")', 'if (kind === "pptx" || kind === "video" || kind === "unsupported")'))

    # Keep unresolved sources for share/add-to-chat, so each action can mint
    # fresh URLs or acquire a separate draft lease just like the PDF viewer.
    patch("components/ui/FilePreviewSession.tsx",
          "880506e7b45cdf83e8dc57935ed049491bdac351b2f91d843d98552d2450064b",
          ('import { loadLocalAttachmentPreview }', 'import { isPptxFile, PPTX_MIME } from "../../lib/filePreview";\nimport { loadLocalAttachmentPreview }'),
          ('function pdfActionsSource(', 'function documentActionsSource('),
          ('mimeType: item.mimeType ?? "application/pdf",',
           'mimeType: item.kind === "document" ? PPTX_MIME : item.mimeType ?? "application/pdf",'),
          ('selected.kind === "pdf" ? (selected.actionsSource ?? pdfActionsSource(selected)) : undefined;',
           '''selected.kind === "pdf" || isPptxFile(selected)
      ? (selected.actionsSource ?? documentActionsSource(selected))
      : undefined;'''))
    patch("components/ui/FilePreviewModal.android.tsx",
          "2fb181b3c74029cffc9089cd482f7d570d30f29fb33eeae862dd094d1f321e98",
          ('import { PdfPreview }', '''import { isPptxFile } from "../../lib/filePreview";
import { PptxPreview } from "../../features/files/PptxPreview";
import { PdfPreview }'''),
          ('function PdfDocumentPreview(', 'function InlineDocumentModal('),
          ('title={props.source.name ?? gt`PDF`}', 'title={props.source.name ?? (props.source.kind === "pdf" ? gt`PDF` : "PowerPoint")}'),
          ('        <PdfPreview uri={props.source.uri} />', '''        {props.source.kind === "pdf" ? (
          <PdfPreview uri={props.source.uri} />
        ) : (
          <PptxPreview key={props.source.uri} uri={props.source.uri} name={props.source.name ?? "PowerPoint"} />
        )}'''),
          ('  if (source.kind === "pdf") return <PdfDocumentPreview {...props} source={source} />;',
           '''  if (source.kind === "pdf" || (source.kind === "document" && isPptxFile(source)))
    return <InlineDocumentModal {...props} source={source} />;'''))
