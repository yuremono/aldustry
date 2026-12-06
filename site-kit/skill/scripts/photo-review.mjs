import { readFileSync } from "node:fs";
import { join } from "node:path";

export function checkPhotoReview(dir, perWidth) {
  let pages;
  try {
    pages = JSON.parse(readFileSync(join(dir, ".source-photos.json"), "utf8"));
  } catch {
    return ["元サイトの画像確認記録 .source-photos.json がないか、読み込めません"];
  }
  if (!Array.isArray(pages) || !pages.length) return ["元ページの画像確認記録が空です"];
  const problems = [];
  const used = new Set();
  for (const page of pages) {
    if (!/^https?:\/\//i.test(page?.page) || !Array.isArray(page.images)) {
      problems.push("ページの URL・画像一覧を確認してください");
      continue;
    }
    for (const image of page.images) {
      if (!image?.url || (typeof image.description !== "string" || !image.description.trim()) || !["photo", "other"].includes(image.kind)) {
        problems.push(`${page.page} に未確認の画像があります`);
        continue;
      }
      if (image.kind === "photo") {
        if (image.file) used.add(image.file);
      }
    }
  }
  const shown = new Set(Object.values(perWidth).flatMap(result => result.shownPhotos));
  for (const file of used) {
    const path = typeof file === "string" ? file.split("/").map(encodeURIComponent).join("/") : "";
    if (!shown.has(file) && !shown.has(path)) problems.push(`採用した写真がPC・スマホのどちらにも表示されません: ${file}`);
  }
  return [...new Set(problems)];
}
