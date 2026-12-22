"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ChangeEvent,
} from "react";
import { Surface } from "./softtouch/Surface";
import { Icon, type IconName } from "./softtouch/Icon";
import SocialButton from "./social/SocialButton";

const IMAGE_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "tiff",
  "tif", "ico", "heic", "heif", "avif",
]);
const VIDEO_EXTENSIONS = new Set([
  "mp4", "mov", "avi", "webm", "mkv", "flv", "wmv", "m4v",
]);
const AUDIO_EXTENSIONS = new Set([
  "mp3", "wav", "ogg", "aac", "flac", "m4a", "wma", "opus",
]);
const ALLOWED_EXTENSIONS = new Set([
  ...IMAGE_EXTENSIONS,
  ...VIDEO_EXTENSIONS,
  ...AUDIO_EXTENSIONS,
  "pdf", "doc", "docx", "txt", "rtf", "odt", "csv", "xls", "xlsx",
  "ppt", "pptx", "md", "zip", "tar", "gz", "7z", "rar",
]);

const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export interface UploadFile {
  file: File;
  id: string;
  preview: string | null;
  error: string | null;
}

interface FileUploaderProps {
  files: UploadFile[];
  onFilesChange: (files: UploadFile[]) => void;
  maxFiles?: number;
  disabled?: boolean;
}

function getExtension(name: string) {
  const parts = name.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

function getFileIcon(extension: string): IconName {
  if (VIDEO_EXTENSIONS.has(extension)) return "play";
  if (AUDIO_EXTENSIONS.has(extension)) return "music";
  return "file";
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFileCategory(ext: string): "image" | "video" | "audio" | "document" {
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  if (AUDIO_EXTENSIONS.has(ext)) return "audio";
  return "document";
}

export default function FileUploader({
  files, onFilesChange, maxFiles = 20, disabled = false,
}: FileUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ownedUrls = useRef(new Set<string>());

  useEffect(() => {
    const active = new Set(files.map((file) => file.preview));
    for (const url of ownedUrls.current) {
      if (!active.has(url)) {
        URL.revokeObjectURL(url);
        ownedUrls.current.delete(url);
      }
    }
  }, [files]);

  useEffect(() => {
    const urls = ownedUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  function processFiles(incoming: File[]) {
    if (disabled) return;
    const available = Math.max(0, maxFiles - files.length);
    const additions = incoming.slice(0, available).map((file): UploadFile => {
      const ext = getExtension(file.name);
      let error: string | null = null;

      if (!ALLOWED_EXTENSIONS.has(ext)) {
        error = `Unsupported file type: .${ext}`;
      } else if (file.size > MAX_FILE_SIZE_BYTES) {
        error = `File exceeds ${MAX_FILE_SIZE_MB}MB limit`;
      }

      const preview = IMAGE_EXTENSIONS.has(ext) && !error
        ? URL.createObjectURL(file)
        : null;
      if (preview) ownedUrls.current.add(preview);

      return { file, id: crypto.randomUUID(), preview, error };
    });

    onFilesChange([...files, ...additions].slice(0, maxFiles));
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = Array.from(event.dataTransfer.files);
    if (dropped.length) processFiles(dropped);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) processFiles(Array.from(event.target.files));
    event.target.value = "";
  }

  function removeFile(id: string) {
    onFilesChange(files.filter((file) => file.id !== id));
  }

  return (
    <div className="rs-upload">
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        disabled={disabled}
        onChange={handleInputChange}
        data-testid="file-input"
      />

      <SocialButton
        className="rs-drop"
        icon="attach"
        pressed={dragging}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <span>
          <span>{dragging ? "Release to upload" : "Drop files here or click to browse"}</span>
          <small>Max {MAX_FILE_SIZE_MB}<span className="keep-case">MB</span> per file</small>
        </span>
      </SocialButton>

      {files.map(({ id, file, preview, error }) => (
        <Surface key={id} surfaceRole="well" className="rs-file">
          {preview ? (
            <img src={preview} alt="" width={40} height={40} />
          ) : (
            <Icon name={getFileIcon(getExtension(file.name))} />
          )}
          <div>
            <div className="keep-case">{file.name}</div>
            <small role={error ? "alert" : undefined}>{error || <span className="keep-case">{formatSize(file.size)}</span>}</small>
          </div>
          <SocialButton
            className="rs-icon-only"
            treatment="flat"
            icon="close"
            title="Remove file"
            aria-label="Remove file"
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              removeFile(id);
            }}
          />
        </Surface>
      ))}
    </div>
  );
}
