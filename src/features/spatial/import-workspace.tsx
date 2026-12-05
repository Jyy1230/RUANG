"use client";
import Link from "next/link";
import { GlbUpload } from "../create/glb-upload";
import { ARPreparation } from "../planning/ar-preparation";
import { EquipmentMeasurements } from "../planning/workspace";
import { EquipmentThumbnail } from "../planning/equipment-thumbnail";
import { contextPath } from "../planning/assets";
import { usePlan } from "./use-plan";
import { resolveEquipment } from "./store";
export function ImportWorkspace({ equipmentId }: { equipmentId?: string }) {
  const { plan, ready } = usePlan();
  if (!ready) return <p role="status">Loading import workspace…</p>;
  const item = equipmentId ? resolveEquipment(plan, equipmentId) : undefined;
  if (equipmentId && !item)
    return (
      <>
        <h1 className="text-h1 font-semibold">
          Equipment not found on this device
        </h1>
        <Link className="secondary mt-4" href="/import">
          Import without saved equipment context
        </Link>
      </>
    );
  return (
    <div className="import-workspace mx-auto max-w-3xl">
      <h1 className="text-h1 font-semibold">
        {item ? "Bring it into view" : "Bring in your own 3D model"}
      </h1>
      {item ? (
        <div className="selected-equipment-row my-4">
          <EquipmentThumbnail
            id={item.id}
            image={item.referenceImage}
            name={item.name}
            className="h-14 w-14"
          />
          <div>
            <p className="text-caption text-muted">Selected equipment</p>
            <p className="font-semibold">{item.name}</p>
          </div>
        </div>
      ) : null}
      <div id="model-import" className="my-4">
        <GlbUpload
          key={item?.id ?? "custom"}
          equipmentId={item?.id}
          showNext={false}
        />
      </div>
      {item && <EquipmentMeasurements id={item.id} />}
      <ARPreparation />
      {item && (
        <>
          <Link
            href={contextPath("/space-fit", item?.id)}
            className="secondary w-full mt-4"
          >
            Continue to space check →
          </Link>
          <Link
            href={contextPath("/space-fit", item?.id)}
            className="text-action mx-auto mt-1 justify-center"
          >
            Skip for now
          </Link>
        </>
      )}
    </div>
  );
}
