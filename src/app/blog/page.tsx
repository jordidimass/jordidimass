import type { Metadata } from 'next';
import { getAllPosts } from '../../lib/posts';
import PostRow from '@/components/blog/PostRow';

export const dynamic = "force-static";
export const revalidate = 3600; // seconds

export const metadata: Metadata = {
  title: "Blog",
  description: "Thoughts on software development, physics, and whatever else is on my mind.",
  openGraph: {
    title: "Blog | Jordi Dimas",
    description: "Thoughts on software development, physics, and whatever else is on my mind.",
    url: "https://www.jordidimass.com/blog",
  },
  alternates: { canonical: "https://www.jordidimass.com/blog" },
};

export default async function BlogPage() {
  const posts = await getAllPosts();

  return (
    <div className="jd-page min-h-dvh">
      <h1 className="jd-display jd-page-title jd-focus">blog</h1>
      {posts.length === 0 ? (
        <p className="text-brand-muted">nothing here yet.</p>
      ) : (
        <ul className="jd-dim-list">
          {posts.map((post) => (
            <PostRow key={post.slug} post={post} />
          ))}
        </ul>
      )}
    </div>
  );
}
