import { notFound } from "next/navigation";
import { getAction, getProduct } from "@/server/db/queries";
import { PublishedDetailView } from "@/components/PublishedViews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ArtifactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = getAction(id);
  if (!a) notFound();
  const p = getProduct(a.productId);

  return (
    <PublishedDetailView
      row={{
        id: a.id,
        productId: a.productId,
        productName: p?.name || a.productId,
        category: p?.category || null,
        oldPrice: a.oldPrice,
        newPrice: a.newPrice,
        discountPct: a.discountPct,
        mediaPath: a.mediaPath,
        decidedAt: a.decidedAt,
        publishedUrl: a.publishedUrl,
        validUntil: a.validUntil,
        postText: a.postText,
      }}
    />
  );
}
