import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'

import Breadcrumbs from '../components/Breadcrumbs.jsx'
import { useSeo, injectJsonLd } from '../lib/seo.js'
import {
  getBlogPostBySlug,
  getRelatedPosts,
} from '../lib/content/blogData.js'

import { ArrowLeft, Clock, Tag } from 'lucide-react'

function renderBlock(block, idx) {
  if (!block || typeof block !== 'object') return null
  switch (block.type) {
    case 'h2':
      return <h2 key={idx} className="mt-8 font-display text-2xl font-normal text-foreground">{block.text}</h2>
    case 'p':
      return <p key={idx} className="mt-4 text-muted-foreground leading-8">{block.text}</p>
    default:
      return null
  }
}

export default function BlogPost() {
  const { slug } = useParams()

  const post = useMemo(() => getBlogPostBySlug(slug), [slug])
  const related = useMemo(() => getRelatedPosts(slug, 3), [slug])

  const breadcrumbs = useMemo(
    () => [
      { label: 'Home', to: '/' },
      { label: 'Blog', to: '/blog' },
      { label: post?.title || 'Article', to: `/blog/${slug || ''}` },
    ],
    [post?.title, slug],
  )

  useSeo({
    title: post ? `${post.title} | Resume PRO` : 'Article | Resume PRO',
    description: post?.excerpt || 'AI resume building guidance and career tips.',
    canonicalUrl: window.location?.href,
    openGraph: {
      type: 'article',
      title: post?.title,
      description: post?.excerpt,
      url: window.location?.href,
    },
    twitter: {
      card: 'summary_large_image',
      title: post?.title,
      description: post?.excerpt,
    },
  })

  injectJsonLd(
    `article-${slug}`,
    post
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.excerpt,
          author: { '@type': 'Organization', name: post.author || 'Resume PRO Team' },
          datePublished: post.publishedAt,
          keywords: Array.from(new Set([...(post.tags || []), post.category].filter(Boolean))).join(', '),
        }
      : {},
  )

  if (!post) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={breadcrumbs} />
          <div className="rounded-2xl border border-border bg-card shadow-card p-6 sm:p-8">
            <h1 className="font-display text-3xl font-normal text-foreground">Article not found</h1>
            <p className="mt-4 text-muted leading-7">The blog post you're looking for doesn't exist.</p>
            <div className="mt-8">
              <Link
                to="/blog"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Blog
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-20">
      <div className="mx-auto max-w-4xl">
        <Breadcrumbs items={breadcrumbs} />

        <article
          className="rounded-2xl border border-border bg-card shadow-card p-6 sm:p-8"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-xs text-primary-text">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                {post.category}
              </div>
              <h1 className="mt-3 font-display text-3xl sm:text-4xl font-normal tracking-tight text-foreground">{post.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted">
                <span>{post.author || 'Resume PRO Team'}</span>
                <span aria-hidden="true">•</span>
                <span>{new Date(post.publishedAt).toLocaleDateString()}</span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary-text" aria-hidden="true" />
                  {post.readingTimeMinutes} min read
                </span>
              </div>
            </div>
          </div>

          <p className="mt-6 text-lg leading-8 text-muted-foreground">{post.excerpt}</p>

          <div className="mt-8">
            {post.body.map((b, idx) => renderBlock(b, idx))}
          </div>
        </article>

        {related.length ? (
          <section className="mt-10">
            <h2 className="font-display text-2xl font-normal text-foreground">Related posts</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {related.map((p) => (
                <Link
                  key={p.slug}
                  to={`/blog/${p.slug}`}
                  className="rounded-xl border border-border bg-card shadow-card p-5 hover:border-primary/40 transition-colors"
                >
                  <div className="font-mono text-xs text-primary-text">{p.category}</div>
                  <div className="mt-2 text-base font-medium text-foreground">{p.title}</div>
                  <div className="mt-2 text-xs text-muted leading-relaxed">{p.excerpt}</div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
