import Link from 'next/link';
import type { PostMetadata } from '@/lib/posts';

const formatDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export default function PostRow({ post }: { post: PostMetadata }) {
  return (
    <li className="jd-post-row border-t border-[var(--color-hair)] last:border-b">
      <Link
        href={`/posts/${post.slug}`}
        className="flex flex-col gap-3 py-7 md:flex-row md:items-baseline md:justify-between md:gap-10 md:py-9"
      >
        <span className="jd-display text-balance text-[clamp(2.25rem,5vw,4.75rem)]">{post.title}</span>
        <time dateTime={post.date} className="shrink-0 text-[15px] text-brand-muted">
          {formatDate.format(new Date(post.date)).toLowerCase()}
        </time>
      </Link>
    </li>
  );
}
