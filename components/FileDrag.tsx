import React, { useState, useRef, useEffect } from "react";
import { ArrowUp, UploadCloud, Folder, Image } from "lucide-react";
import ImagePreview from "./ImagePreview";
import { getFileIconType } from "@/lib/utils";
import { DOCUMENT_FILE_ACCEPT } from "@/services/files";

interface FileDropzoneProps {
  title: string;
  multiple?: boolean;
  onChange?: (files: File[], name?: string, multiple?: boolean) => void;
  onRemarkChange?: (fileName: string, remark: string) => void;
  name?: string;
  claimInputs?: any;
  /** Show a note input per file. Defaults to `multiple` (misc slots need notes). */
  remarks?: boolean;
  /**
   * "inline" (default): compact bar with the title and an Upload link (popups).
   * "dropzone": title above a full-width dashed upload area (claim form).
   */
  variant?: "inline" | "dropzone";
}

const FileDrag: React.FC<FileDropzoneProps> = ({
  title,
  multiple = false,
  onChange,
  onRemarkChange,
  name,
  claimInputs,
  remarks,
  variant = "inline",
}) => {
  const labelId = React.useId();
  const showRemarks = remarks ?? multiple;
  // const [files, setFiles] = useState<File[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [imagePreview, setImagePreview] = useState<{
    fileURL: File | null | string;
    file: string;
  }>({ fileURL: null, file: "" });
  const [modalOpen, setModalOpen] = useState(false);
  // const handleFiles = (newFiles: FileList | File[]) => {
  //   const fileArray = Array.from(newFiles);
  //   const updatedFiles = multiple ? [...files, ...fileArray] : [fileArray[0]];
  //   setFiles(updatedFiles);
  //   onChange?.(updatedFiles, name, multiple);
  // };
  const handleFiles = (newFiles: FileList | File[]) => {
  const fileArray = Array.from(newFiles);
  
  if (multiple) {
    //  Don't update local state — parent will update claimInputs after upload succeeds
    onChange?.(fileArray, name, multiple);
  } else {
    // single file — same behavior
    setFiles([fileArray[0]]);
    onChange?.(fileArray, name, multiple);
  }
};
  // useEffect(() => {
  //   if (!claimInputs?.length) {
  //     return;
  //   }
  //   setFiles(claimInputs);
  // }, [claimInputs]);

  useEffect(() => {
  //  Always sync — even when parent clears to [] after failed upload
  if (claimInputs !== undefined) {
    setFiles(Array.isArray(claimInputs) ? claimInputs : claimInputs ? [claimInputs] : []);
  }
}, [claimInputs]);

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const openFileDialog = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(e.target.files);
    }
    // allow picking the same file again after removing it
    e.target.value = "";
  };

  // const removeFile = (index: number) => {
  //   setFiles((prev) => prev.filter((_, i) => i !== index));
  // };


  const removeFile = (index, file) => {
    onChange?.(file, "remove", false);
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileClick = (file) => {
    if (Array.isArray(file)) {
      // If it's an array, loop through the files and handle them
      file.forEach((f) => {
        if (!f || (!f.url && !f.fileName)) {
          console.error("File or file URL is missing for an array element.");
          return;
        }
        openFileInNewTab(f);

      });
    } else {
      // If it's a single file, apply the same logic as before
      if (!file || (!file.url && !file.fileName)) {
        console.error("File or file URL is missing.");
        return;
      }
      openFileInNewTab(file);
    }
  };

  function openFileInNewTab(f) {
    const fileURL = f?.url || URL.createObjectURL(f?.file);
    const fileType = getFileIconType(f?.fileName);

    if (fileType === "image") {
      setModalOpen(true);
      // pass the File itself for local files so the preview can save it under its original name
      setImagePreview({ fileURL: f?.url || f?.file || fileURL, file: f?.fileName });
    } else if (fileType === "pdf") {
      const newWindow = window.open(fileURL, "_blank");
      newWindow.onload = () => {
        newWindow.print();
      };
    } else if (fileType === "excel") {
      window.open(fileURL, "_blank");
    } else {
      window.open(fileURL, "_blank");
    }
  }

const getDisplayName = (file: any) => {
  if (file?.name) return file.name; // raw File object (before upload)
  if (file?.fileName) {
    const keyWithoutFolder = file.fileName.split('/').pop() || "";
    // strip the _UUID part
    const withoutUUID = keyWithoutFolder.replace(/_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, '');
    return withoutUUID || keyWithoutFolder;
  }
  return "";
};
  const dropHandlers = { onDragOver: handleDragOver, onDragLeave: handleDragLeave, onDrop: handleDrop };

  const hiddenInput = (
    <input
      type="file"
      accept={DOCUMENT_FILE_ACCEPT}
      multiple={multiple}
      hidden
      ref={inputRef}
      aria-label={`Upload ${title.trim()}`}
      onChange={handleInputChange}
    />
  );

  const fileList =
    files.length > 0 ? (
      <div className="flex flex-wrap items-center gap-4 p-4">
        {files?.map((file, index) => (
          <div key={index} className="relative text-center">
            <div
              onClick={() => handleFileClick(file)}
              className="cursor-pointer rounded border bg-card p-2"
              title={getDisplayName(file)}
            >
              {file?.type?.startsWith("image/") ? (
                <Image className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
              ) : (
                <Folder className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
              )}
            </div>
            <div className="mt-1 max-w-[80px] truncate text-xs" title={getDisplayName(file)}>
              {getDisplayName(file)}
            </div>
            {showRemarks && (
              <input
                type="text"
                placeholder="Add note..."
                maxLength={30}
                aria-label={`Note for ${getDisplayName(file)}`}
                defaultValue={file?.remark && file.remark !== "custom remark" ? file.remark : ""}
                onChange={(e) => onRemarkChange?.(file?.fileName || file?.name, e.target.value)}
                className={`mt-1 w-[80px] rounded border bg-background px-1 py-0.5 text-xs ${
                  !file?.remark || file?.remark === "custom remark" ? "border-critical" : "border-input"
                }`}
                onClick={(e) => e.stopPropagation()} // prevent file open on click
                title={file?.remark || ""}
              />
            )}
            <button
              type="button"
              onClick={() => removeFile(index, file)}
              aria-label={`Remove ${getDisplayName(file)}`}
              className="focus-ring absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-card text-xs font-bold text-critical shadow outline-none"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        ))}
      </div>
    ) : null;

  const preview = (
    <ImagePreview
      open={modalOpen}
      onClose={() => setModalOpen(false)}
      file={imagePreview.fileURL}
      documentName={imagePreview.file}
    />
  );

  if (variant === "dropzone") {
    return (
      <div className="mb-5 w-full max-w-full">
        <p id={labelId} className="mb-2 text-xs font-bold uppercase tracking-wide text-foreground">
          {title}
        </p>
        <button
          type="button"
          aria-labelledby={labelId}
          onClick={() => inputRef.current?.click()}
          {...dropHandlers}
          className={`focus-ring flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary px-4 py-3 text-xs font-bold uppercase tracking-wide text-primary-pressed outline-none transition-colors hover:bg-primary-tint/70 pointer-coarse:min-h-12 ${
            isDragging ? "bg-primary-tint ring-2 ring-primary" : "bg-primary-tint/50"
          }`}
        >
          <ArrowUp className="size-4" aria-hidden="true" />
          {isDragging ? `Drop file${multiple ? "s" : ""} here` : "Upload doc"}
        </button>
        {hiddenInput}
        {fileList}
        {preview}
      </div>
    );
  }

  return (
    <div className="mb-3 w-full max-w-full rounded-md border bg-primary-tint p-0">
      {/* Header */}
      <div
        className={`flex min-h-[50px] w-full cursor-pointer items-center justify-center rounded-md p-4 transition-all duration-200 ${
          isDragging ? "border-2 border-dashed border-primary bg-primary-tint" : "border bg-primary-tint"
        }`}
        onClick={() => inputRef.current.click()}
        {...dropHandlers}
      >
        {isDragging ? (
          <div className="text-center text-primary">
            <UploadCloud className="mx-auto mb-1 h-6 w-6" aria-hidden="true" />
            Drop file{multiple ? "s" : ""} here
          </div>
        ) : (
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
              <Folder className="h-5 w-5 text-primary" aria-hidden="true" />
              {title}
            </div>
            <button type="button" className="focus-ring flex items-center justify-between gap-1 rounded text-sm font-semibold text-link outline-none hover:underline">
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              Upload
            </button>
          </div>
        )}
        {hiddenInput}
      </div>
      {fileList}
      {preview}
    </div>
  );
};

export default FileDrag;
