import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { revalidateTag } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";

// Fetch all categories
export async function GET(req: NextRequest) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get("page") || 1);
  const pageSize = Math.min(Number(searchParams.get("pageSize") || 10), 100);
  const q = (searchParams.get("q") || "").trim();
  const sort = searchParams.get("sort") || "createdAt";
  const order = (searchParams.get("order") || "desc") as "asc" | "desc";

  const where: Prisma.CategoryWhereInput | undefined = q
    ? {
        OR: [
          { name: { contains: q, mode: Prisma.QueryMode.insensitive } },
          { slug: { contains: q, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : {};

  const [total, data] = await Promise.all([
    prisma.category.count({ where }),
    prisma.category.findMany({
      where,
      orderBy: { [sort]: order },
      include: {
        _count: {
          select: { products: true },
        },
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({ page, pageSize, total, data });
}

// Create Category
export async function POST(req: NextRequest) {
    const { response } = await requireAdminApi();
    if (response) return response;

    try {
        const formData = await req.formData();
        const name = formData.get("name") as string;
        const slug = formData.get("slug") as string;
        const description = formData.get("description") as string | null;
        const imageValue = formData.get("image");
        const imageFileValue = formData.get("imageFile");
        const imageFile =
            imageFileValue instanceof File && imageFileValue.size > 0
                ? imageFileValue
                : null;
        const submittedImage =
            typeof imageValue === "string" ? imageValue.trim() || null : null;

        if (!name || !slug) {
            return NextResponse.json({ success: false, message: "Name and slug are required" }, { status: 400 });
        }

        // Check duplicate slug
        const existing = await prisma.category.findFirst({
            where: { slug },
        });

        if (existing) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Category with this slug already exists",
                },
                { status: 400 }
            );
        }

        let imageUrl: string | null | undefined = submittedImage;
        if (imageFile) {
            const bytes = await imageFile.arrayBuffer();
            const buffer = Buffer.from(bytes);
            const uploadDir = path.join(process.cwd(), "public/images/categories");
            await mkdir(uploadDir, { recursive: true }); // Ensure directory exists
            const filename = `${Date.now()}-${path.basename(imageFile.name)}`;
            const filepath = path.join(uploadDir, filename);
            await writeFile(filepath, buffer);
            imageUrl = `/images/categories/${filename}`;
        }

        // Create category
        const category = await prisma.category.create({
            data: {
                name,
                slug,
                description,
                image: imageUrl,
            },
        });
        revalidateTag("categories", { expire: 0 });
        revalidateTag("products", "max");
        return NextResponse.json({ success: true, category }, { status: 201 });
    } catch (error) {
        console.error("Category create error:", error);
        return NextResponse.json(
            { success: false, message: "Server error" },
            { status: 500 }
        );
    }
}

// Update Category
export async function PUT(req: NextRequest) {
    const { response } = await requireAdminApi();
    if (response) return response;

    try {
        const id = req.nextUrl.searchParams.get("id");
        if (!id) {
            return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 });
        }

        const formData = await req.formData();
        const name = formData.get("name") as string;
        const slug = formData.get("slug") as string;
        const description = formData.get("description") as string | null;
        const imageValue = formData.get("image");
        const imageFileValue = formData.get("imageFile");
        const imageFile =
            imageFileValue instanceof File && imageFileValue.size > 0
                ? imageFileValue
                : null;
        const submittedImage =
            typeof imageValue === "string" ? imageValue.trim() || null : undefined;

        if (!name || !slug) {
            return NextResponse.json({ success: false, message: "Name and slug are required" }, { status: 400 });
        }

        const existing = await prisma.category.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 });
        }

        if (slug !== existing.slug) {
            const duplicate = await prisma.category.findFirst({ where: { slug } });
            if (duplicate) {
                return NextResponse.json({ success: false, message: "Slug is already in use" }, { status: 400 });
            }
        }

        let imageUrl: string | null | undefined =
            submittedImage === undefined ? existing.image : submittedImage;
        if (imageFile) {
            if (existing.image?.startsWith("/images/categories/")) {
                const oldImagePath = path.join(
                    process.cwd(),
                    "public",
                    existing.image.slice(1)
                );
                try { await unlink(oldImagePath); } catch (err) { console.error("Failed to delete old image:", err); }
            }

            const bytes = await imageFile.arrayBuffer();
            const buffer = Buffer.from(bytes);
            const uploadDir = path.join(process.cwd(), "public/images/categories");
            await mkdir(uploadDir, { recursive: true });
            const filename = `${Date.now()}-${path.basename(imageFile.name)}`;
            const filepath = path.join(uploadDir, filename);
            await writeFile(filepath, buffer);
            imageUrl = `/images/categories/${filename}`;
        }

        const category = await prisma.category.update({
            where: { id },
            data: { name, slug, description, image: imageUrl },
        });

        revalidateTag("categories", { expire: 0 });
        revalidateTag("products", "max");
        return NextResponse.json({ success: true, category });
    } catch (error) {
        console.error(`Category update error:`, error);
        return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
    }
}

// Delete Category
export async function DELETE(req: NextRequest) {
    const { response } = await requireAdminApi();
    if (response) return response;

    try {
        const id = req.nextUrl.searchParams.get("id");
        if (!id) {
            return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 });
        }

        const existing = await prisma.category.findUnique({
            where: { id },
            include: { children: true } 
        });
        if (!existing) {
            return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 });
        }

        await prisma.$transaction(async (tx) => {
            if (existing.children.length > 0) {
                await tx.category.updateMany({ where: { parentId: id }, data: { parentId: null } });
            }
            await tx.productCategory.deleteMany({ where: { categoryId: id } });
            await tx.category.delete({ where: { id } });
        });
        revalidateTag("categories", { expire: 0 });
        revalidateTag("products", "max");

        if (existing.image?.startsWith("/images/categories/")) {
            const imagePath = path.join(
                process.cwd(),
                "public",
                existing.image.slice(1)
            );
            try { await unlink(imagePath); } catch (err) { console.error("Failed to delete image file:", err); }
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error(`Category delete error:`, error);
        let errorMessage = "Server error during category deletion.";
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            errorMessage = `Database error: ${error.code}. ${error.meta?.cause || 'No specific cause provided.'}`;
        } else if (error instanceof Error) {
            errorMessage = error.message;
        }
        return NextResponse.json({ success: false, message: errorMessage }, { status: 500 });
    }
}
