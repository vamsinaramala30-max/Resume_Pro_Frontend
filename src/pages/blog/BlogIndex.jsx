import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, Search, Tag, X } from 'lucide-react';
import Breadcrumbs from '../../components/Breadcrumbs.jsx';
import { useSeo, injectJsonLd } from '../../lib/seo.js';
import {
  blogCategories,
  blogPosts,
  blogTags,
  searchPosts,
} from '../../lib/content/blogData.js';

export default function BlogIndex() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedTag, setSelectedTag] = useState('');

  useSeo({
    title: 'Career & Resume Blog | Resume PRO',
    description:
      'Actionable guides on ATS resume formatting, LinkedIn alignment, AI career tools, and interview conversion strategies.',
    canonicalUrl: typeof window !== 'undefined' ? window.location?.href : '',
  });

  injectJsonLd('blog-index-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Resume PRO Career & Resume Blog',
    blogPost: blogPosts.map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.excerpt,
      datePublished: p.publishedAt,
    })),
  });

  const filteredPosts = useMemo(
    () =>
      searchPosts({
        query,
        category: selectedCategory,
        tag: selectedTag,
      }),
    [query, selectedCategory, selectedTag]
  );

  const hasFilters = Boolean(query.trim() || selectedCategory || selectedTag);

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setSelectedTag('');
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-6xl space-y-8">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Blog', to: '/blog' },
          ]}
        />

        <header className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-primary-text">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Career &amp; Resume Playbook
          </div>

          <div className="space-y-2 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
              Practical strategies for modern job searches
            </h1>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Research-backed advice on passing ATS parsers, quantifying achievements, aligning LinkedIn profiles, and using AI thoughtfully.
            </p>
          </div>

          {/* Search & Category Filters */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search blog articles"
                  placeholder="Search articles, topics, or keywords..."
                  className="w-full min-h-[44px] rounded-xl border border-border bg-surface pl-10 pr-4 py-2 text-base sm:text-sm text-foreground placeholder:text-muted outline-none focus:border-primary"
                />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-foreground hover:bg-surface-hover transition"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Filters
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  selectedCategory === ''
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                }`}
              >
                All Topics ({blogPosts.length})
              </button>
              {blogCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) => (prev === cat ? '' : cat))
                  }
                  className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    selectedCategory === cat
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface-elevated text-muted hover:text-foreground'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by tag">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted mr-1 inline-flex items-center gap-1">
                <Tag className="h-3 w-3 text-primary-text" aria-hidden="true" /> Tags:
              </span>
              {blogTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag((prev) => (prev === tag ? '' : tag))}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedTag === tag
                      ? 'border-primary bg-primary/15 text-primary-text'
                      : 'border-border bg-surface text-muted hover:text-foreground'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        </header>

        {filteredPosts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-foreground">No matching articles found</h2>
            <p className="text-sm text-muted max-w-md mx-auto">
              Try clearing active filters or searching a broader term like &ldquo;ATS&rdquo; or &ldquo;LinkedIn&rdquo;.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
            >
              Show All Articles
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {filteredPosts.map((post) => (
              <article
                key={post.slug}
                className="group rounded-3xl border border-border bg-card p-6 shadow-card hover:shadow-card-hover hover:border-primary/40 transition flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-bold text-primary-text">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Clock className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
                      {post.readingTimeMinutes} min read
                    </span>
                  </div>

                  <h2 className="text-xl font-black text-foreground group-hover:text-primary-text transition-colors">
                    <Link to={`/blog/${post.slug}`} className="hover:underline">
                      {post.title}
                    </Link>
                  </h2>

                  <p className="text-sm text-muted leading-relaxed">
                    {post.excerpt}
                  </p>

                  {post.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-muted"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-border/80 text-xs">
                  <span className="text-muted">
                    {post.author || 'Resume PRO Team'} •{' '}
                    {new Date(post.publishedAt).toLocaleDateString()}
                  </span>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="inline-flex min-h-[36px] items-center gap-1 font-bold text-primary-text hover:underline shrink-0"
                  >
                    Read article <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
