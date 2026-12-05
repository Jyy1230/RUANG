import { equipment, priceLabel } from "../planning/catalogue";
import { assetForEquipment } from "../planning/assets";
import thumbnails from "../planning/catalogue-thumbnails.json";
import { categoryBackground } from "../planning/category-backgrounds";
import type { AIResults } from "./contracts";

export function conciseFinderText(text: string, count: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentence = clean.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? clean;
  const words = sentence.split(" ");
  return words.length > count
    ? words
        .slice(0, count)
        .join(" ")
        .replace(/[,:;]$/, "") + "…"
    : sentence;
}
/** IDs select catalogue records; AI prose can never supply product facts or image URLs. */
export function finderResults(data: AIResults["discover-equipment"]) {
  const seen = new Set<string>();
  const products = data.recommendations.flatMap((recommendation) => {
    const product = equipment.find(
      (item) => item.id === recommendation.equipmentId,
    );
    if (!product || seen.has(product.id) || seen.size >= 3) return [];
    const bullets = [
      ...new Set(
        [recommendation.reason, ...recommendation.considerations]
          .map((text) => conciseFinderText(text, 15))
          .filter(Boolean),
      ),
    ].slice(0, 2);
    if (!bullets.length) return [];
    seen.add(product.id);
    return [
      {
        product,
        bullets,
        price: priceLabel(product),
        image:
          thumbnails[product.id as keyof typeof thumbnails]?.src ??
          assetForEquipment(product.id)!.illustration,
        background: categoryBackground[product.category] ?? "#F7F5EF",
      },
    ];
  });
  return { goal: data.goal ? conciseFinderText(data.goal, 28) : "", products };
}
