import type { Metadata } from 'next';
import { getAllPosts } from '../../lib/posts';
import AnimatedBlogPost from '@/components/AnimatedBlogPost';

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
    <div className="min-h-[calc(100dvh-4rem)] bg-brand-bg pt-24 pb-8 px-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-light tracking-widest mb-12 text-right text-brand-accent font-serif">
          blog
        </h1>
        {posts.length === 0 ? (
          <p className="text-gray-400 text-center">No posts found.</p>
        ) : (
          posts.map((post, index) => (
            <AnimatedBlogPost key={post.slug} post={post} index={index} />
          ))
        )}
      </div>
    </div>
  );
}
