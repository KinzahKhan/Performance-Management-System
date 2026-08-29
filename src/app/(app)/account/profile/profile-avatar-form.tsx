"use client";

import { useActionState, useRef, useState } from "react";
import { updateAvatarAction, type ActionState } from "@/actions/profile";
import { Avatar, BitmojiIcon } from "@/components/avatar";

const initialState: ActionState = {};
const MAX_FILE_BYTES = 1.4 * 1024 * 1024; // leaves headroom under the server's ~1.5MB data-url cap

export default function ProfileAvatarForm({
  name,
  currentAvatarUrl,
}: {
  name: string;
  currentAvatarUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateAvatarAction, initialState);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFileError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("That image is too large — please use one under ~1.4MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={name} avatarUrl={preview ?? currentAvatarUrl} size={16} />
        <div>
          <p className="font-medium">{name}</p>
          <p className="text-xs text-slate-500">This is how you appear across Performance MS.</p>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Upload a photo</p>
        <form action={formAction} className="space-y-2">
          <input type="hidden" name="mode" value="upload" />
          <input type="hidden" name="avatarDataUrl" value={preview ?? ""} />
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFile}
              className="text-sm"
            />
            {preview && (
              <button type="submit" disabled={pending} className="btn-primary">
                {pending ? "Saving…" : "Save photo"}
              </button>
            )}
          </div>
          {fileError && <p className="text-sm text-red-600">{fileError}</p>}
        </form>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Or pick a generic avatar</p>
        <div className="flex gap-3">
          {(["male", "female"] as const).map((v) => (
            <form key={v} action={formAction}>
              <input type="hidden" name="mode" value="bitmoji" />
              <input type="hidden" name="bitmoji" value={v} />
              <button
                type="submit"
                disabled={pending}
                className="w-16 h-16 rounded-full flex items-center justify-center border border-slate-200 hover:border-[#0138f0] transition-colors"
                style={{ background: v === "male" ? "#eef2ff" : "#fdf2f8" }}
                title={v === "male" ? "Male avatar" : "Female avatar"}
              >
                <BitmojiIcon variant={v} color={v === "male" ? "#0138f0" : "#db2777"} />
              </button>
            </form>
          ))}
        </div>
      </div>

      {currentAvatarUrl && (
        <form action={formAction}>
          <input type="hidden" name="mode" value="clear" />
          <button type="submit" disabled={pending} className="text-sm text-slate-500 underline underline-offset-2">
            Remove photo
          </button>
        </form>
      )}

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
    </div>
  );
}
