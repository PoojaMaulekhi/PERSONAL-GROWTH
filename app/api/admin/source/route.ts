import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceBySlug } from "@/lib/auth-guard";

const ALLOWED_DIRS = new Set(["app", "components", "actions", "lib", "prisma"]);
const ALLOWED_ROOT_FILES = new Set([
  "README.md",
  "CODE_ROADMAP.txt",
  "package.json",
  "middleware.ts",
  "next.config.ts",
  "tsconfig.json",
]);
const ALLOWED_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".css",
  ".prisma",
  ".md",
  ".txt",
  ".json",
  ".mjs",
]);

function normalizeRelative(input: string): string | null {
  const cleaned = input.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("\0")) return null;
  if (cleaned.split("/").some((seg) => seg === ".." || seg === ".")) {
    return null;
  }
  const top = cleaned.split("/")[0];
  if (!cleaned.includes("/")) {
    return ALLOWED_ROOT_FILES.has(cleaned) ? cleaned : null;
  }
  if (!ALLOWED_DIRS.has(top)) return null;
  const ext = path.extname(cleaned).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;
  return cleaned;
}

function getLanguageFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".tsx":
      return "tsx";
    case ".ts":
    case ".mjs":
      return "ts";
    case ".css":
      return "css";
    case ".prisma":
      return "prisma";
    case ".json":
      return "json";
    case ".md":
      return "markdown";
    default:
      return "text";
  }
}

async function listFilesRecursive(
  projectRoot: string,
  dirRelative: string
): Promise<Array<{ path: string; folder: string; size: number }>> {
  const fullDir = path.join(projectRoot, dirRelative);
  const results: Array<{ path: string; folder: string; size: number }> = [];

  let entries;
  try {
    entries = await fs.readdir(fullDir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const rel = `${dirRelative}/${entry.name}`;
    if (entry.isDirectory()) {
      const nested = await listFilesRecursive(projectRoot, rel);
      results.push(...nested);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) continue;
      const stat = await fs.stat(path.join(projectRoot, rel));
      results.push({
        path: rel,
        folder: dirRelative.split("/")[0],
        size: stat.size,
      });
    }
  }
  return results;
}

export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get("slug") ?? "";
    if (!slug) {
      return NextResponse.json(
        { error: "Missing workspace slug." },
        { status: 400 }
      );
    }

    const ctx = await requireWorkspaceBySlug(slug, ["OWNER", "ADMIN"]);
    if (!ctx) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const projectRoot = path.resolve(process.cwd());
    const fileParam = req.nextUrl.searchParams.get("file");

    if (!fileParam) {
      const dirLists = await Promise.all(
        Array.from(ALLOWED_DIRS).map((dir) =>
          listFilesRecursive(projectRoot, dir)
        )
      );
      const rootFiles: Array<{ path: string; folder: string; size: number }> = [];
      for (const name of ALLOWED_ROOT_FILES) {
        try {
          const stat = await fs.stat(path.join(projectRoot, name));
          if (stat.isFile()) {
            rootFiles.push({ path: name, folder: "root", size: stat.size });
          }
        } catch {
          // ignore missing optional root file
        }
      }

      const files = [...rootFiles, ...dirLists.flat()].sort((a, b) =>
        a.path.localeCompare(b.path)
      );

      return NextResponse.json({ files }, { headers: { "Cache-Control": "no-store" } });
    }

    const safeRel = normalizeRelative(fileParam);
    if (!safeRel) {
      return NextResponse.json(
        { error: "File path is not allowed." },
        { status: 403 }
      );
    }

    const resolved = path.resolve(projectRoot, safeRel);
    if (!resolved.startsWith(projectRoot + path.sep)) {
      return NextResponse.json(
        { error: "Invalid file path." },
        { status: 403 }
      );
    }

    const stat = await fs.stat(resolved);
    if (!stat.isFile()) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const content = await fs.readFile(resolved, "utf-8");
    const lines = content.split(/\r?\n/).length;

    return NextResponse.json(
      {
        path: safeRel,
        language: getLanguageFromPath(safeRel),
        size: stat.size,
        lines,
        content,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to read file";
    const status = message.startsWith("Unauthorized")
      ? 401
      : (error as NodeJS.ErrnoException)?.code === "ENOENT"
        ? 404
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
