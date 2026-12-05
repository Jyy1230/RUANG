"use client";

import { useEffect, useRef, useState } from "react";
import { Box, UploadCloud, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { contextPath } from "@/features/planning/assets";
import { ImportGuide } from "../planning/import-guide";
import { Disclosure } from "@/features/planning/visual-ui";
import { usePlan } from "@/features/spatial/use-plan";
import { ModelViewer } from "@/components/three/model-viewer";
import { validateGlb, validateGlbFile } from "@/lib/import/validate-glb";
import { shrinkGlbTextures } from "./shrink-glb-textures";

type ImportedModel = {
  file: File;
  name: string;
  originalSize: number;
  revision: number;
};

/** Single local-import flow: validate, optionally optimise textures, then reuse the viewer. */
export function GlbUpload({
  equipmentId,
  showNext = true,
}: { equipmentId?: string; showNext?: boolean } = {}) {
  const { plan } = usePlan();
  const [model, setModel] = useState<ImportedModel | null>(null);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [optimise, setOptimise] = useState(true);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  useEffect(
    () => () => {
      revision.current++;
    },
    [],
  );

  async function choose(file: File | undefined, count = 1) {
    if (!file) return;
    const current = ++revision.current;
    setMessage("");
    setNote("");
    setPreparing(true);
    setModel(null);
    setDragging(false);
    try {
      if (count !== 1) throw new Error("Choose one GLB at a time.");
      validateGlbFile(file);
      const validation = await validateGlb(
        new Uint8Array(await file.arrayBuffer()),
      );
      let prepared = file;
      const notes: string[] = [];
      if (optimise) {
        try {
          const result = await shrinkGlbTextures(file);
          if (result.resized) {
            // Never hand an invalid repacked model to the viewer. Fall back to
            // the original upload if this browser cannot optimise it safely.
            await validateGlb(new Uint8Array(await result.file.arrayBuffer()));
            prepared = result.file;
            notes.push(
              `Reduced ${result.resized} high-resolution texture${result.resized > 1 ? "s" : ""} to 2048px. Geometry and model proportions are unchanged.`,
            );
          }
        } catch {
          notes.push(
            "Texture optimisation was unavailable for this file/browser. Loading your original GLB unchanged; a smaller export may work better on phones.",
          );
        }
      }
      if (validation.warnings)
        notes.push(
          `The model validator reported ${validation.warnings} warning(s). Check material appearance and AR conversion on your device.`,
        );
      if (current !== revision.current) return;
      setModel({
        file: prepared,
        name: file.name,
        originalSize: file.size,
        revision: current,
      });
      setNote(notes.join(" "));
    } catch (error) {
      if (current === revision.current)
        setMessage(
          error instanceof Error
            ? error.message
            : "This file could not be read.",
        );
    } finally {
      if (current === revision.current) {
        setPreparing(false);
        if (input.current) input.current.value = "";
      }
    }
  }
  function remove() {
    revision.current++;
    setModel(null);
    setPreparing(false);
    setMessage("");
    setNote("");
    if (input.current) input.current.value = "";
  }

  return (
    <section aria-labelledby="glb-heading" className="space-y-4">
      <h2 id="glb-heading" className="sr-only">
        Local model import
      </h2>
      <details className="glb-picker" open={!model || undefined}>
        <summary
          className={
            model
              ? "min-h-11 cursor-pointer text-small font-semibold"
              : "sr-only"
          }
        >
          Replace model
        </summary>
        <div
          className={`glb-upload-box rounded-[20px] border-2 border-dashed p-5 text-center ${dragging ? "border-accent bg-[#D5E7E3]" : "border-border bg-surface"}`}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setDragging(true);
          }}
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            void choose(
              event.dataTransfer.files[0],
              event.dataTransfer.files.length,
            );
          }}
        >
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-card bg-[#E9EFE8]">
            <UploadCloud size={26} className="text-accent" aria-hidden="true" />
          </span>
          <p className="text-small font-semibold">
            {model
              ? "Try another model"
              : equipmentId
                ? "Upload a matching 3D model"
                : "Upload a 3D model"}
          </p>
          <p id="glb-help" className="mt-2 text-caption text-muted">
            GLB · Max 50 MB · Device only
          </p>
          <label htmlFor="glb-file" className="sr-only">
            Import 3D Model
          </label>
          <input
            ref={input}
            id="glb-file"
            tabIndex={-1}
            type="file"
            accept=".glb,model/gltf-binary"
            disabled={preparing}
            onChange={(event) =>
              void choose(event.target.files?.[0], event.target.files?.length)
            }
            className="sr-only"
            aria-describedby="glb-help"
          />
          <button
            type="button"
            className="glb-choose"
            disabled={preparing}
            onClick={() => input.current?.click()}
          >
            <UploadCloud size={18} aria-hidden />
            Choose GLB file
          </button>
        </div>
      </details>
      {preparing && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-control bg-[#E9EFE8] p-4 text-small"
        >
          <span
            className="h-5 w-5 shrink-0 rounded-full border-2 border-border border-t-accent motion-safe:animate-spin"
            aria-hidden="true"
          />
          Validating and preparing model…
        </div>
      )}
      {message && (
        <p role="alert" className="safety-note !text-error">
          {message}
        </p>
      )}
      <ImportGuide />
      {model ? (
        <>
          <div className="flex items-start gap-2 text-small">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
            <div className="min-w-0">
              <p className="break-words font-medium">{model.name}</p>
              <p className="mt-1 text-caption text-muted">
                {(model.originalSize / 1048576).toFixed(2)} MB original ·{" "}
                {(model.file.size / 1048576).toFixed(2)} MB loaded
              </p>
            </div>
          </div>
          <ModelViewer
            physicalDimensions={
              equipmentId ? plan.measurements[equipmentId] : undefined
            }
            key={model.revision}
            file={model.file}
            alt={`Uploaded 3D model: ${model.name}`}
            sample={false}
          />
          {showNext && (
            <Link
              href={contextPath("/space-fit", equipmentId)}
              className="secondary w-full"
            >
              Continue to space check →
            </Link>
          )}
        </>
      ) : (
        !preparing && (
          <div className="flex items-center justify-center gap-2 py-2 text-caption text-muted">
            <Box size={16} aria-hidden="true" />
            Your 3D preview appears after import
          </div>
        )
      )}
      {(model || preparing) && (
        <button
          type="button"
          onClick={remove}
          className="block min-h-12 text-small text-muted underline"
        >
          {preparing ? "Cancel import" : "Remove model"}
        </button>
      )}
      <Disclosure title="Advanced Settings">
        <label className="flex min-h-12 items-center gap-3 text-small">
          <input
            type="checkbox"
            checked={optimise}
            disabled={preparing}
            onChange={(event) => setOptimise(event.target.checked)}
          />
          Optimise large textures for mobile (2048px maximum)
        </label>
        <p>
          Turn off before selecting a file to retain original texture
          resolution. Geometry and proportions stay unchanged. If optimisation
          is unavailable, the original file is loaded.
        </p>
        <p>
          Export a GLB from Hi3D or your supplier. Reloading or leaving this
          screen clears the imported model; no file is uploaded to a server.
        </p>
        {note && <p role="status">{note}</p>}
      </Disclosure>
    </section>
  );
}
