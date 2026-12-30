import { renderPostMarkdown } from '@/lib/markdown';
import TableOfContents from './blog/TableOfContents';
import MobileToc from './blog/MobileToc';
import ReadingProgressBar from './blog/ReadingProgressBar';
import BackToTop from './blog/BackToTop';

export interface PostMetadata {
  title: string;
  date: string;
}

export interface BlogPostDisplayProps {
  metadata: PostMetadata;
  content: string;
}

export default async function BlogPostDisplay({ metadata, content }: BlogPostDisplayProps) {
  const { content: rendered, headings } = await renderPostMarkdown(content);
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(metadata.date)).toLowerCase();
  const hasToc = headings.length > 1;

  return (
    <>
      <ReadingProgressBar />
      <div className="jd-post mx-auto grid max-w-5xl grid-cols-1 gap-10 px-6 pb-24 pt-10 lg:max-w-none lg:grid-cols-[minmax(0,68ch)_220px] lg:justify-between lg:px-[var(--edge)]">
        <header className="lg:col-span-2">
          <h1 className="jd-display jd-focus max-w-[12em] text-balance text-[clamp(3rem,8.4vw,8.5rem)]">{metadata.title}</h1>
          <p className="mt-6 text-[15px] text-brand-muted">{formattedDate}</p>
        </header>
        <article className="min-w-0">
          {hasToc && (
            <div className="mb-6">
              <MobileToc headings={headings} />
            </div>
          )}
          <div className="jd-rise">{rendered}</div>
        </article>
        {hasToc && <TableOfContents headings={headings} />}
      </div>
      <BackToTop />
    </>
  );
}
