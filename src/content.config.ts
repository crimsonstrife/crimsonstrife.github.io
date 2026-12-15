import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import tagRegistry from './data/tags.json';

/**
 * Project tags are a controlled vocabulary, not free text. They were free text
 * until Sept 2026 and drifted to 110 labels across 68 projects - `PHP 8.3`,
 * `PHP 8.1`, `PHP 7.3+` and `PHP` were four separate tags
 * Frontmatter carries the human-readable LABEL ("C++"); `src/data/tags.json`
 * maps that to the URL slug. Adding a tag means adding a row there first.
 */
const TAG_LABELS = tagRegistry.map((tag) => tag.label) as [string, ...string[]];
const TAG_KINDS = ['tech', 'discipline', 'subject'] as const;

/**
 * Every repeatable list on the site is a collection with a Zod schema, so a
 * missing field or a mistyped category fails the build instead of shipping a
 * broken section.
 *
 * Astro writes JSON Schema files to `.astro/collections/` on each build.
 *
 * Ordering note: getCollection() returns file()-loaded entries sorted by id,
 * which discards the order of the JSON array. Anything order-sensitive carries
 * an explicit `order` key and is sorted at the call site.
 */

const CATEGORIES = [
  'games',
  '3d',
  'branding',
  'web',
  'textures',
  'blueprints',
  'tools',
  'uxui',
  'cad',
  'video',
] as const;

/**
 * The context a project was made in, distinct from `category` records, so the two are separate axes. Mods are deliberately their own value rather than folded into games
 */
const TRACKS = [
  'professional',
  'independent',
  'mods',
  'education',
  'content',
] as const;

const links = z
  .object({
    repo: z.url().optional(),
    live: z.url().optional(),
    /** Project documentation, when the docs are separate from the live application. */
    docs: z.url().optional(),
    /** A release or download page, for things that are installed rather than visited. */
    download: z.url().optional(),
  })
  .default({});

/**
 * The gallery holds three kinds of item. A tile renders from `media.type`:
 * an optimized image, a YouTube embed, or a Sketchfab 3D viewer.
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      category: z.enum(CATEGORIES),
      summary: z.string().default(''),
      /**
       * The year the work shipped, or was last substantially worked on. This
       * is the archive's primary sort key and what its era grouping reads.
       */
      year: z.number().int().min(1990).max(2100),
      /**
       * True when `year` is a best estimate rather than a sourced date, and
       * renders as "c. 2015". Much of the pre-2017 work predates any system I have for tracking dates, so the archive is full of guesses.
       */
      yearApprox: z.boolean().default(false),
      /** The context the work was made in. See TRACKS above. */
      track: z.enum(TRACKS),
      /**
       * Optional pin, ascending, applied only within a year.
       */
      order: z.number().int().nonnegative().optional(),
      /**
       * Marks the project for the full-width feature panel above the gallery -
       * the 2017 site's "showbox". Only the first featured project renders.
       */
      featured: z.boolean().default(false),
      /** Selling points shown beside a featured project. */
      featureHighlights: z
        .array(
          z.object({
            icon: z.string(),
            title: z.string(),
            body: z.string(),
          })
        )
        .default([]),
      /**
       * Marks a long-form write-up. Drives the "Case study" label, a reading
       * estimate, and once there are enough headings, a table of contents.
       * Everything else about the entry is unchanged; this only affects how
       * the detail page is presented.
       */
      /**
       * Still being built. `year` stays for sorting; the label reads "In
       * development" instead. `yearApprox` says "I am unsure which year this
       * was", which is a different claim from "this is not finished"
       */
      ongoing: z.boolean().default(false),
      caseStudy: z.boolean().default(false),
      /** Must exist in src/data/tags.json. See TAG_LABELS above. */
      tags: z.array(z.enum(TAG_LABELS)).default([]),
      /**
       * Attribution for artwork that isn't mine. Rendered wherever the
       * image is shown, so a commissioned piece can headline a project without implying I made it.
       * Very useful for game artwork or video thumbnails, where the work may not be mine but I want to show it in context.
       */
      imageCredit: z
        .object({
          name: z.string(),
          role: z.string().optional(),
          url: z.url().optional(),
        })
        .optional(),
      links,
      /**
       * Optional. A project with nothing to show yet still needs a title.
       */
      media: z
        .discriminatedUnion('type', [
        z.object({
          type: z.literal('image'),
          thumbnail: image(),
          full: image().optional(),
        }),
        z.object({
          type: z.literal('youtube'),
          videoId: z.string(),
        }),
        z.object({
          type: z.literal('sketchfab'),
          modelId: z.string(),
          /**
           * A still for the gallery tile. Sketchfab has no derivable thumbnail
           * URL, so without one the tile falls back to a titled panel.
           */
          poster: image().optional(),
        }),
        ])
        .optional(),
      /**
       * Supporting images shown after the write-up, opening in the shared
       * lightbox. Paths are relative to this Markdown file, like `media`.
       */
      gallery: z
        .object({
          title: z.string().optional(),
          items: z
            .array(
              z.object({
                image: image(),
                alt: z.string(),
                caption: z.string().optional(),
              })
            )
            .min(1),
        })
        .optional(),
    }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      /** Drafts are excluded from production builds but visible in `astro dev`. */
      draft: z.boolean().default(false),
      heroImage: image().optional(),
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    /**
     * A résumé-length version of the page body. about.md renders in full in the
     * homepage About section. The printable résumé uses this instead, where they are not. Omitted, /resume falls back
     * to the full body.
     */
    summary: z.string().optional(),
  }),
});

/** Shared shape for the two résumé timelines. */
/**
 * A bullet point. A bare string appears everywhere. The object form exists for
 * lines that belong on the site but not "on paper".
 */
const highlight = z.union([
  z.string(),
  z.object({
    text: z.string(),
    print: z.boolean().default(true),
  }),
]);

const timelineEntry = z.object({
  id: z.string(),
  order: z.number().int().positive(),
  title: z.string(),
  organization: z.string(),
  period: z.string(),
  /**
   * Machine-readable bounds for the same span `period` describes in prose.
   * `end` omitted means the role is current. These drive the printable
   * résumé's history window and the structured data - `period` stays the
   * only thing rendered.
   */
  start: z.string().regex(/^\d{4}(-\d{2})?$/, 'Expected YYYY or YYYY-MM'),
  end: z.string().regex(/^\d{4}(-\d{2})?$/, 'Expected YYYY or YYYY-MM').optional(),
  summary: z.string().default(''),
  /** Bullet points, where the role has them. */
  highlights: z.array(highlight).default([]),
  credentialId: z.string().optional(),
  credentialUrl: z.url().optional(),
  /**
   * Technical/professional roles. The site lists every entry (the most recent
   * few up front, the rest behind a toggle); the printable résumé at /resume
   * shows only the entries flagged here.
   */
  technical: z.boolean().default(false),
  /**
   * Editorial suppression for the printed résumé
   */
  printable: z.boolean().default(true),
  /**
   * Replaces `period` on the printed résumé only. Lets one entry cover the span
   * that two entries describe on the site. A promotion inside the same company
   * is worth two rows on a timeline and one row on a résumé.
   */
  printPeriod: z.string().optional(),
});

const experience = defineCollection({
  loader: file('src/data/experience.json'),
  schema: timelineEntry,
});

const education = defineCollection({
  loader: file('src/data/education.json'),
  schema: timelineEntry,
});

const certifications = defineCollection({
  loader: file('src/data/certifications.json'),
  schema: ({ image }) =>
    z.object({
      id: z.string(),
      order: z.number().int().positive(),
      title: z.string(),
      issuer: z.string().optional(),
      issued: z.string().regex(/^\d{4}-\d{2}$/, 'Expected a YYYY-MM month'),
      /**
       * Lapsed credentials stay on the site - the training still counts - and
       * are labeled as expired rather than removed.
       */
      expires: z.string().regex(/^\d{4}-\d{2}$/, 'Expected a YYYY-MM month').optional(),
      credentialId: z.string().optional(),
      credentialUrl: z.url().optional(),
      badge: image().optional(),
    }),
});

/** Recognitions rather than credentials: community awards, cadet honors. */
const awards = defineCollection({
  loader: file('src/data/awards.json'),
  schema: ({ image }) =>
    z.object({
      id: z.string(),
      order: z.number().int().positive(),
      title: z.string(),
      issuer: z.string(),
      issued: z.string().regex(/^\d{4}-\d{2}$/, 'Expected a YYYY-MM month').optional(),
      credentialUrl: z.url().optional(),
      badge: image().optional(),
    }),
});

const skills = defineCollection({
  loader: file('src/data/skills.json'),
  schema: z.object({
    id: z.string(),
    order: z.number().int().positive(),
    label: z.string(),
    items: z.array(z.string()).min(1),
    /**
     * The subset to print at /resume. A printed résumé is read in about six
     * seconds, so it wants the relevant dozen rather than the honest seventy -
     * but the site keeps the full list, because the full list is true. Omit
     * this and the group prints every item in `items`.
     */
    printItems: z.array(z.string()).optional(),
  }),
});

const interests = defineCollection({
  loader: file('src/data/interests.json'),
  schema: z.object({
    id: z.string(),
    order: z.number().int().positive(),
    label: z.string(),
    icon: z.string().regex(/^[a-z0-9-]+:[a-z0-9-]+$/, 'Expected an Iconify name'),
  }),
});

/**
 * A page written for one kind of job application, at /for/<id>/.
 *
 * Job postings for engineering roles tend to ask for depth in a handful of
 * named domains rather than everything at once.
 *
 * These began as unlisted application links and are now public: they are linked
 * from the homepage after the archive, indexed, and in the sitemap.
 */
const roles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/roles' }),
  schema: z.object({
    /** The role as postings name it, e.g. "Game Systems Engineer". */
    role: z.string(),
    headline: z.string(),
    /** One line for the card that links here from the homepage. */
    blurb: z.string(),
    /**
     * The meta description.
     */
    description: z.string(),
    intro: z.string(),
    /** Lower sorts first in the homepage list. */
    order: z.number().int().positive(),
    domains: z
      .array(
        z.object({
          label: z.string(),
          /** One sentence on what the work below actually demonstrates. */
          note: z.string(),
          /** Project ids, i.e. the filename stem in src/content/projects. */
          projects: z.array(z.string()).min(1),
        })
      )
      .min(1),
    /**
     * What the role lacks or is less experienced in.
     */
    gaps: z.array(z.string()).default([]),
  }),
});

const tags = defineCollection({
  loader: file('src/data/tags.json'),
  schema: z.object({
    /** URL slug, used as /work/tag/<id>/. */
    id: z.string(),
    label: z.string(),
    /**
     * `tech` is anything you would list as a technology; `discipline` is what was done; `subject` is what the work was about. The split lets a page about
     * engineering capability show the first two and leave the franchise names out of it.
     */
    kind: z.enum(TAG_KINDS),
  }),
});

const categories = defineCollection({
  loader: file('src/data/categories.json'),
  schema: z.object({
    id: z.enum(CATEGORIES),
    order: z.number().int().positive(),
    label: z.string(),
  }),
});

const tracks = defineCollection({
  loader: file('src/data/tracks.json'),
  schema: z.object({
    id: z.enum(TRACKS),
    order: z.number().int().positive(),
    label: z.string(),
    blurb: z.string(),
  }),
});

const social = defineCollection({
  loader: file('src/data/social.json'),
  schema: z.object({
    id: z.string(),
    order: z.number().int().positive(),
    label: z.string(),
    url: z.url(),
    /** Full profile URL used by structured data when the visible link is a short URL. */
    canonicalUrl: z.url().optional(),
    icon: z
      .string()
      .regex(
        /^(?:[a-z0-9-]+:[a-z0-9-]+|\/[a-z0-9/_-]+\.png)$/,
        'Expected an Iconify name like "fa6-brands:github" or a root-relative PNG path'
      ),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a 6-digit hex color'),
    description: z.string(),
  }),
});

export const collections = {
  projects,
  blog,
  pages,
  experience,
  education,
  certifications,
  awards,
  skills,
  interests,
  roles,
  tags,
  categories,
  tracks,
  social,
};
