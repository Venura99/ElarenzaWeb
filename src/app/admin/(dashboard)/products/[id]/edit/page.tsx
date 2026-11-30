import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import ProductForm, { type ProductFormValues } from "@/components/admin/ProductForm";
import { asVariantType } from "@/lib/format";
import { updateProductAction } from "../../actions";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await db.query.products.findFirst({
    where: eq(schema.products.id, id),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)] },
      variants: true,
    },
  });

  if (!product) notFound();

  const initialValues: ProductFormValues = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    description: product.description,
    gender: product.gender as ProductFormValues["gender"],
    concentration: product.concentration,
    topNotes: product.topNotes,
    middleNotes: product.middleNotes,
    baseNotes: product.baseNotes,
    featured: product.featured,
    isActive: product.isActive,
    bundleIncludes: product.bundleIncludes ?? "",
    availableUntil: product.availableUntil ?? "",
    codAllowed: product.codAllowed,
    giftOptions: product.giftOptions ?? "",
    discountPercent: product.discountPercent,
    discountUntil: product.discountUntil ?? "",
    images: product.images.map((img) => ({ id: img.id, url: img.url })),
    variants: product.variants.map((v) => ({
      id: v.id,
      type: asVariantType(v.type),
      sizeMl: v.sizeMl,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      discountApplies: v.discountApplies,
      stock: v.stock,
    })),
  };

  const boundAction = updateProductAction.bind(null, product.id);

  return (
    <div>
      <h1 className="font-serif text-3xl text-ink">Edit Product</h1>
      <div className="mt-6">
        <ProductForm
          initialValues={initialValues}
          action={boundAction}
          submitLabel="Save Changes"
        />
      </div>
    </div>
  );
}
