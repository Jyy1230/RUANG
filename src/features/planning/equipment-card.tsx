import Link from "next/link";
import { findEquipment } from "./catalogue";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { catalogueCardPrice } from "./catalogue-card-price";
import thumbnails from "./catalogue-thumbnails.json";

const categoryBackground: Record<string, string> = {
  "Hospital Beds": "#AFCFC7",
  Wheelchairs: "#D6B7BA",
  "Walking Aids": "#DCC7A7",
  "Commode Chairs": "#BCCDD7",
  "Comfort & Wellness": "#CDC0D3",
  "Home & Living": "#BBCBAD",
};
export function EquipmentCard({
  item,
  src,
  modelAvailable = false,
  categoryOnly = false,
}: {
  item: { id: string; name: string; category: string };
  src: string;
  confirmed?: boolean;
  modelAvailable?: boolean;
  categoryOnly?: boolean;
}) {
  const research = findEquipment(item.id)?.research;
  const thumbnail =
    !categoryOnly && modelAvailable
      ? thumbnails[item.id as keyof typeof thumbnails]
      : undefined;
  return (
    <article
      className={`equipment-card ${categoryOnly ? "category-card" : "catalogue-product-card"}`}
    >
      <Link
        href={
          categoryOnly
            ? `/equipment?category=${encodeURIComponent(item.category)}`
            : `/equipment/${item.id}`
        }
        aria-label={
          categoryOnly
            ? `Explore ${item.category}`
            : `View details: ${item.name}`
        }
        className="equipment-card-link"
      >
        <div
          className={`equipment-card-image ${!categoryOnly ? "catalogue-product-image" : ""}`}
          style={
            !categoryOnly
              ? {
                  backgroundColor: thumbnail
                    ? (categoryBackground[item.category] ?? "#F7F5EF")
                    : "#F7F5EF",
                }
              : undefined
          }
        >
          <Image
            src={thumbnail?.src ?? src}
            alt={
              categoryOnly
                ? `${item.category} conceptual category illustration`
                : research
                  ? modelAvailable
                    ? `${item.name} Hi3D-generated model render`
                    : `${item.category} category illustration — not this product`
                  : `${item.name} legacy example illustration`
            }
            width={640}
            height={640}
            sizes="(min-width:1024px) 250px, (min-width:640px) 30vw, 45vw"
          />
        </div>
        <div className="equipment-card-body">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 font-semibold text-small">
              {categoryOnly ? item.category : item.name}
            </h3>
            {categoryOnly && (
              <ChevronRight
                size={18}
                className="shrink-0 text-accent"
                aria-hidden="true"
              />
            )}
          </div>
          {!categoryOnly && (
            <>
              {research && (
                <>
                  <p className="catalogue-supplier">{research.supplier}</p>
                  <p className="catalogue-price">
                    {catalogueCardPrice(research.price)}
                  </p>
                </>
              )}
              <span className="catalogue-render-label">
                {modelAvailable
                  ? "Hi3D model render"
                  : research
                    ? "Category illustration"
                    : "Legacy example"}
              </span>
            </>
          )}
        </div>
      </Link>
    </article>
  );
}
