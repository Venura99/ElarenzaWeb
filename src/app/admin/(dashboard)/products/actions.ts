"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { newId, now } from "@/db/helpers";
import { saveUploadedImages, deleteStoredImage } from "@/lib/image-storage";
import { asVariantType, type VariantType } from "@/lib/format";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

async function uniqueSlug(base: string, ignoreId?: string) {
  let slug = slugify(base) || "product";
  let suffix = 1;
  while (
    await db.query.products.findFirst({
      where: ignoreId
        ? and(eq(schema.products.slug, slug), ne(schema.products.id, ignoreId))
        : eq(schema.products.slug, slug),
    })
  ) {
    suffix += 1;
    slug = `${slugify(base)}-${suffix}`;
  }
  return slug;
}

type VariantInput = {
  type: VariantType;
  sizeMl: number;
  price: number;
  compareAtPrice: number | null;
  discountApplies: boolean;
  stock: number;
};

/**
 * An offer date is stored exactly as the date input produces it, YYYY-MM-DD,
 * so it can be compared against the current Sri Lankan date as a string.
 * Anything else is treated as "no end date" rather than silently stored and
 * never matching.
 */
function parseOfferDate(value: FormDataEntryValue | null): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

/**
 * A whole percent between 0 and 90. Anything else is read as no discount
 * rather than stored and silently misapplied — a stray 900 in this field
 * would otherwise mean giving the stock away.
 */
function parseDiscountPercent(value: FormDataEntryValue | null): number {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const percent = Math.round(Number(raw));
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.min(90, percent);
}

function parseVariants(json: string): VariantInput[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((v) => {
        const type = asVariantType(String(v.type));
        const compareAtPrice = Number(v.compareAtPrice);
        return {
          type,
          sizeMl: Number(v.sizeMl),
          price: Number(v.price),
          // Anything that is not a usable number, including a blank field,
          // is stored as "no comparison price" rather than as zero.
          compareAtPrice:
            v.compareAtPrice === null ||
            v.compareAtPrice === "" ||
            !Number.isFinite(compareAtPrice) ||
            compareAtPrice <= 0
              ? null
              : compareAtPrice,
          // Absent means included: a variant saved before this existed, or
          // by anything that does not know about it, keeps the old behaviour.
          discountApplies: v.discountApplies !== false,
          stock: Number(v.stock),
        };
      })
      // A gift set has no millilitre size, so only the others must declare one.
      .filter(
        (v) =>
          (v.type === "BUNDLE" ? v.sizeMl >= 0 : v.sizeMl > 0) &&
          v.price >= 0 &&
          Number.isFinite(v.stock)
      );
  } catch {
    return [];
  }
}

export async function createProductAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const gender = String(formData.get("gender") ?? "UNISEX");
  const concentration = String(formData.get("concentration") ?? "Eau de Parfum");
  const topNotes = String(formData.get("topNotes") ?? "");
  const middleNotes = String(formData.get("middleNotes") ?? "");
  const baseNotes = String(formData.get("baseNotes") ?? "");
  const featured = formData.get("featured") === "on";
  const isActive = formData.get("isActive") === "on";
  const bundleIncludes = String(formData.get("bundleIncludes") ?? "").trim();
  const availableUntil = parseOfferDate(formData.get("availableUntil"));
  const codAllowed = formData.get("codAllowed") === "on";
  const giftOptions = String(formData.get("giftOptions") ?? "").trim();
  const discountPercent = parseDiscountPercent(formData.get("discountPercent"));
  const discountUntil = parseOfferDate(formData.get("discountUntil"));
  const variants = parseVariants(String(formData.get("variantsJson") ?? "[]"));
  const imageFiles = formData.getAll("images").filter((f): f is File => f instanceof File);

  if (!name || !brand || !description || variants.length === 0) {
    throw new Error("Name, brand, description and at least one variant are required.");
  }

  const slug = await uniqueSlug(name);
  const uploadedImages = await saveUploadedImages(imageFiles);

  const productId = newId();
  const timestamp = now();

  await db.insert(schema.products).values({
    id: productId,
    slug,
    name,
    brand,
    description,
    gender,
    concentration,
    topNotes,
    middleNotes,
    baseNotes,
    featured,
    isActive,
    bundleIncludes: bundleIncludes || null,
    availableUntil,
    codAllowed,
    giftOptions: giftOptions || null,
    discountPercent,
    discountUntil,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  if (uploadedImages.length > 0) {
    await db.insert(schema.productImages).values(
      uploadedImages.map((img, i) => ({
        id: newId(),
        url: img.url,
        publicId: img.publicId,
        position: i,
        productId,
      }))
    );
  }

  await db.insert(schema.productVariants).values(
    variants.map((v) => ({ id: newId(), ...v, productId }))
  );

  const product = { id: productId };

  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/collections/gift-sets");
  revalidatePath("/");
  redirect(`/admin/products/${product.id}/edit`);
}

export async function updateProductAction(productId: string, formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const brand = String(formData.get("brand") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const gender = String(formData.get("gender") ?? "UNISEX");
  const concentration = String(formData.get("concentration") ?? "Eau de Parfum");
  const topNotes = String(formData.get("topNotes") ?? "");
  const middleNotes = String(formData.get("middleNotes") ?? "");
  const baseNotes = String(formData.get("baseNotes") ?? "");
  const featured = formData.get("featured") === "on";
  const isActive = formData.get("isActive") === "on";
  const bundleIncludes = String(formData.get("bundleIncludes") ?? "").trim();
  const availableUntil = parseOfferDate(formData.get("availableUntil"));
  const codAllowed = formData.get("codAllowed") === "on";
  const giftOptions = String(formData.get("giftOptions") ?? "").trim();
  const discountPercent = parseDiscountPercent(formData.get("discountPercent"));
  const discountUntil = parseOfferDate(formData.get("discountUntil"));
  const variants = parseVariants(String(formData.get("variantsJson") ?? "[]"));
  const imageFiles = formData.getAll("images").filter((f): f is File => f instanceof File);
  const removedImageIds = String(formData.get("removedImageIds") ?? "")
    .split(",")
    .filter(Boolean);

  if (!name || !brand || !description || variants.length === 0) {
    throw new Error("Name, brand, description and at least one variant are required.");
  }

  const existing = await db.query.products.findFirst({
    where: eq(schema.products.id, productId),
    with: { images: true },
  });
  if (!existing) throw new Error("Product not found.");

  const slug = existing.name === name ? existing.slug : await uniqueSlug(name, productId);
  const uploadedImages = await saveUploadedImages(imageFiles);

  if (removedImageIds.length > 0) {
    const toRemove = existing.images.filter((img) => removedImageIds.includes(img.id));
    await db
      .delete(schema.productImages)
      .where(inArray(schema.productImages.id, removedImageIds));
    for (const img of toRemove) {
      await deleteStoredImage(img);
    }
  }

  const maxPosition = existing.images.length;

  await db
    .update(schema.products)
    .set({
      slug,
      name,
      brand,
      description,
      gender,
      concentration,
      topNotes,
      middleNotes,
      baseNotes,
      featured,
      isActive,
      bundleIncludes: bundleIncludes || null,
      availableUntil,
      codAllowed,
      giftOptions: giftOptions || null,
      discountPercent,
      discountUntil,
      updatedAt: now(),
    })
    .where(eq(schema.products.id, productId));

  if (uploadedImages.length > 0) {
    await db.insert(schema.productImages).values(
      uploadedImages.map((img, i) => ({
        id: newId(),
        url: img.url,
        publicId: img.publicId,
        position: maxPosition + i,
        productId,
      }))
    );
  }

  // Variants are replaced wholesale, matching the form's edit semantics.
  await db.batch([
    db.delete(schema.productVariants).where(eq(schema.productVariants.productId, productId)),
    db.insert(schema.productVariants).values(
      variants.map((v) => ({ id: newId(), ...v, productId }))
    ),
  ]);

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/shop");
  revalidatePath(`/shop/${slug}`);
  revalidatePath("/collections/gift-sets");
  revalidatePath("/");
}

export async function deleteProductAction(productId: string) {
  const product = await db.query.products.findFirst({
    where: eq(schema.products.id, productId),
    with: { images: true },
  });
  if (!product) return;

  await db.batch([
    db.delete(schema.productImages).where(eq(schema.productImages.productId, productId)),
    db.delete(schema.productVariants).where(eq(schema.productVariants.productId, productId)),
    db.delete(schema.products).where(eq(schema.products.id, productId)),
  ]);

  for (const img of product.images) {
    await deleteStoredImage(img);
  }

  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/");
}
