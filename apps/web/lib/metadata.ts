import type { Metadata } from "next";
import { TEAM } from "@/content/team";
import { SITE } from "@/content/site";

export const DEFAULT_SOCIAL_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "AMS · Algorithms & Mathematics Society",
};

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  image?: { url: string; width: number; height: number; alt: string };
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
}

/** Keep canonical URLs and share previews consistent across public pages. */
export function createPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  image = DEFAULT_SOCIAL_IMAGE,
  publishedTime,
  modifiedTime,
  author,
}: PageMetadataOptions): Metadata {
  const url = new URL(path, SITE.url).toString();
  const member = TEAM.find(person => person.name === author);
  const authorUrl = member ? new URL(member.pagePath ?? `/team#${member.id}`, SITE.url).toString()
    : author === "AMS Team" ? SITE.url : undefined;
  const shareTitle = absoluteTitle ? title : `${title} · ${SITE.name}`;
  const socialImage = { ...image, url: new URL(image.url, SITE.url).toString() };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(author ? { authors: [{ name: author, ...(authorUrl ? { url: authorUrl } : {}) }] } : {}),
    alternates: { canonical: url },
    openGraph: {
      title: shareTitle,
      description,
      url,
      siteName: SITE.name,
      locale: "en_IN",
      images: [socialImage],
      ...(publishedTime
        ? { type: "article" as const, publishedTime, ...(authorUrl ? { authors: [authorUrl] } : {}), ...(modifiedTime ? { modifiedTime } : {}) }
        : { type: "website" as const }),
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: [socialImage],
    },
  };
}
