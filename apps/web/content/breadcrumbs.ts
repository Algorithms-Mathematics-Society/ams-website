export interface BreadcrumbItem { name: string; path: string; }

export const BREADCRUMB_LABEL = "Breadcrumb";
export const PROFILE_BREADCRUMBS: readonly BreadcrumbItem[] = [
  { name: "Home", path: "/" },
  { name: "Team", path: "/team" },
  { name: "Tilak Jain", path: "/team/tilak-jain" },
];

export function blogBreadcrumbs(post: { title: string; slug: string }): readonly BreadcrumbItem[] {
  return [
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
    { name: post.title, path: `/blog/${post.slug}` },
  ];
}
