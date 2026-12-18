import { siteUrl } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { articles } from "@/lib/articles";
import { supabase } from "@/integrations/supabase/client";
import { getArticleImageUrls } from "@/lib/articles.functions";

const categories = ["الكل", "القهوة", "الصيانة", "التسيير", "الخدمة", "التكوين"] as const;

const T = "مدونة قهوتي — نصائح لعالم المقاهي والمطاعم";
const D = "مقالات عملية بالعربية: كيفاش تولي باريستا، صيانة آلات القهوة، وفتح مقهى ناجح في المغرب.";

export const Route = createFileRoute("/blog/")({
  staticData: { sitemap: true },
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { property: "og:url", content: siteUrl("/blog") }, { name: "twitter:card", content: "summary" }] }),
  component: Blog,
});

function Blog() {
  const published = useQuery({
    queryKey: ["published-drafts"],
    queryFn: async () =>
      (await supabase.from("article_drafts").select("id, slug, title, seo_description, category, published_at, image_path").eq("is_published", true).order("published_at", { ascending: false })).data ?? [],
  });

  const imagePaths = (published.data ?? []).map((d) => d.image_path).filter((p): p is string => !!p);
  const imageUrls = useQuery({
    queryKey: ["article-image-urls", imagePaths.join(",")],
    enabled: imagePaths.length > 0,
    queryFn: async () => (await getArticleImageUrls({ data: { paths: imagePaths } })).urls,
  });

  const [cat, setCat] = useState<(typeof categories)[number]>("الكل");
  const draftsFiltered = (published.data ?? []).filter((d) => cat === "الكل" || d.category === cat);
  const staticFiltered = articles.filter((a) => cat === "الكل" || a.category === cat);

  return (
    <main dir="rtl" className="notranslate mx-auto max-w-4xl px-4 py-10" translate="no">
      <Link to="/" className="text-sm text-muted-foreground">← الرئيسية</Link>
      <h1 className="mt-4 text-3xl font-black">مدونة قهوتي</h1>
      <p className="mt-2 text-muted-foreground">نصائح ودلائل لكل من يشتغل في المقاهي والمطاعم.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            className={`rounded-full border px-4 py-1.5 text-sm font-bold transition ${cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"}`}>
            {c}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {draftsFiltered.map((d) => (
          <Link key={d.id} to="/blog/$slug" params={{ slug: d.slug! }} className="overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary">
            {d.image_path && imageUrls.data?.[d.image_path] && (
              <img src={imageUrls.data[d.image_path]} alt={d.title} loading="lazy" className="aspect-[19/10] w-full object-cover" />
            )}
            <div className="p-5">
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{d.category}</span>
              <h2 className="mt-2 text-lg font-black">{d.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{d.seo_description}</p>
              <span className="mt-3 inline-block text-sm font-bold text-accent">اقرأ المقال ←</span>
            </div>
          </Link>
        ))}
        {staticFiltered.map((a) => (
          <Link key={a.slug} to="/blog/$slug" params={{ slug: a.slug }} className="overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary">
            <img src={a.image} alt={a.title} width={1216} height={640} loading="lazy" className="aspect-[19/10] w-full object-cover" />
            <div className="p-5">
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-primary">{a.category}</span>
              <h2 className="mt-2 text-lg font-black">{a.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{a.excerpt}</p>
              <span className="mt-3 inline-block text-sm font-bold text-accent">اقرأ المقال ←</span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
