"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";

interface FileUploadProps {
  onFileSelect: (fileBase64: string, mimeType: string, fileName: string) => void;
  acceptTypes?: Record<string, string[]>;
  label?: string;
  description?: string;
}

export default function FileUpload({
  onFileSelect,
  acceptTypes = {
    "image/png": [".png"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/webp": [".webp"],
    "application/pdf": [".pdf"],
  },
  label = "Upload your file",
  description = "Drag & drop or click to upload (PDF, PNG, JPG)",
}: FileUploadProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Create preview for images
        if (file.type.startsWith("image/")) {
          setPreview(result);
        } else {
          setPreview(null);
        }
        // Extract base64 data (remove data:mime;base64, prefix)
        const base64Data = result.split(",")[1];
        onFileSelect(base64Data, file.type, file.name);
      };
      reader.readAsDataURL(file);
    },
    [onFileSelect]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptTypes,
    maxFiles: 1,
    multiple: false,
  });

  return (
    <div
      {...getRootProps()}
      className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 ${
        isDragActive
          ? "border-emerald-400 bg-emerald-400/10 shadow-lg shadow-emerald-500/20"
          : fileName
          ? "border-emerald-400/50 bg-emerald-400/5"
          : "border-white/20 bg-white/5 hover:border-emerald-400/30 hover:bg-white/10"
      }`}
    >
      <input {...getInputProps()} />

      {preview ? (
        <div className="flex flex-col items-center gap-4">
          <img
            src={preview}
            alt="Preview"
            className="max-h-48 rounded-xl border border-white/10 object-contain"
          />
          <p className="text-sm text-emerald-400 font-medium">{fileName}</p>
          <p className="text-xs text-white/40">Click or drop to replace</p>
        </div>
      ) : fileName ? (
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-400/20 text-3xl">
            📄
          </div>
          <p className="text-sm text-emerald-400 font-medium">{fileName}</p>
          <p className="text-xs text-white/40">Click or drop to replace</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl transition-transform group-hover:scale-110">
            {isDragActive ? "📥" : "☁️"}
          </div>
          <div>
            <p className="text-base font-medium text-white">{label}</p>
            <p className="mt-1 text-sm text-white/50">{description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
