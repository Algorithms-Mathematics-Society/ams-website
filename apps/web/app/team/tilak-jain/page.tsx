import { createPageMetadata } from "@/lib/metadata";
import { getAllPosts } from "@/lib/blog";
import { FounderProfile } from "@/components/sections/FounderProfile";
import { JsonLd } from "@/components/seo/JsonLd";
import { FOUNDER_PROFILE } from "@/content/team";
import { PROFILE_BREADCRUMBS } from "@/content/breadcrumbs";
import { FOUNDER_PROFILE_JSONLD, breadcrumbJsonLd } from "@/content/seo";

export const metadata = createPageMetadata({
  title: FOUNDER_PROFILE.title,
  absoluteTitle: true,
  image: FOUNDER_PROFILE.socialImage,
  description: FOUNDER_PROFILE.description,
  path: "/team/tilak-jain",
});

export default async function FounderProfilePage() {
  const posts = (await getAllPosts()).filter(post => post.author === "Tilak Jain");
  return <>
    <JsonLd data={FOUNDER_PROFILE_JSONLD} />
    <JsonLd data={breadcrumbJsonLd(PROFILE_BREADCRUMBS)} />
    <FounderProfile posts={posts} />
  </>;
}
