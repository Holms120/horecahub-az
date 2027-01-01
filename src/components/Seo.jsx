import { useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { useTranslation } from 'react-i18next'
import { seoTags } from '../lib/seoTags'
import { collectSeo } from '../lib/seoCollector'

export { metaText } from '../lib/seoTags'

// Head tags for a page. See seoTags() for the accepted props.
export default function Seo(props) {
  const { i18n } = useTranslation()
  const tags = seoTags({ ...props, lang: i18n.language })

  // The HTML arrives with the same tags already in it, for crawlers that do
  // not run JavaScript. React does not adopt them, so drop them here or the
  // page ends up with two descriptions and two canonicals.
  useEffect(() => {
    document.head.querySelectorAll('[data-seo-fallback]').forEach(el => el.remove())
  }, [])

  if (import.meta.env.SSR) {
    collectSeo(tags)
    return null
  }

  return (
    <Helmet>
      {tags.map(({ tag: Tag, attrs, text }, i) =>
        text === undefined ? <Tag key={i} {...attrs} /> : <Tag key={i} {...attrs}>{text}</Tag>
      )}
    </Helmet>
  )
}
