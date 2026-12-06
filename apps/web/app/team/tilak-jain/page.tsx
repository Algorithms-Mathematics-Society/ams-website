import { createPageMetadata } from "@/lib/metadata";
import { getAllPosts } from "@/lib/blog";
import { FounderProfile } from "@/components/sections/FounderProfile";
import { JsonLd } from "@/components/seo/JsonLd";
import { FOUNDER_PROFILE } from "@/content/team";
import { FOUNDER_PROFILE_JSONLD } from "@/content/seo";

export const metadata = createPageMetadata({
  title: FOUNDER_PROFILE.title,
  description: FOUNDER_PROFILE.description,
  path: "/team/tilak-jain",
});

export default async function FounderProfilePage() {
  const posts = (await getAllPosts()).filter(post => post.author === "Tilak Jain");
  return <>
    <JsonLd data={FOUNDER_PROFILE_JSONLD} />
    <FounderProfile posts={posts} />
  </>;
}
