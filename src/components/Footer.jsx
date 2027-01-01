import { Link } from 'react-router-dom'
import { MapPin, Phone, Mail, Instagram, Facebook } from 'lucide-react'
import Logo from './Logo'
import { useTranslation } from 'react-i18next'
import { categoryPath } from '../lib/urls'

export default function Footer() {
  const { t } = useTranslation()

  const COLS = [
    {
      title: t('footer.platform'),
      links: [
        { label: t('footer.equipment'),    href: categoryPath('kitchen') },
        { label: t('footer.staff'),        href: categoryPath('staff') },
        { label: t('footer.suppliers'),    href: '/suppliers' },
        { label: t('footer.allCategories'),href: '/listings' },
      ],
    },
    {
      title: t('footer.company'),
      links: [
        { label: t('footer.about'),    href: '/about' },
        { label: t('footer.blog'),     href: '/blog' },
        { label: t('footer.careers'),  href: '/careers' },
        { label: t('footer.partners'), href: '/partners' },
      ],
    },
    {
      title: t('footer.support'),
      links: [
        { label: t('footer.faq'),     href: '/faq' },
        { label: t('footer.contact'), href: '/contact' },
        { label: t('footer.terms'),   href: '/terms' },
        { label: t('footer.privacy'), href: '/privacy' },
      ],
    },
  ]

  return (
    <footer id="footer" className="bg-navy text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          <div>
            <div className="mb-4">
              <Logo light height={30} />
            </div>
            <p className="text-sm text-white/70 leading-relaxed mb-6">
              {t('footer.desc')}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-white/60 text-xs">
                <Phone size={12} />
                <a href="tel:+994556222912" className="hover:text-white transition-colors">
                  +994 55 622 29 12
                </a>
              </div>
              <div className="flex items-center gap-2 text-white/60 text-xs">
                <Mail size={12} />
                <a href="mailto:horecahub.az@gmail.com" className="hover:text-white transition-colors">
                  horecahub.az@gmail.com
                </a>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <a href="https://www.instagram.com/horecahub.az" aria-label="Instagram" target="_blank" rel="noreferrer"
                  className="text-white/60 hover:text-white transition-colors">
                  <Instagram size={16} />
                </a>
                <a href="https://www.facebook.com/profile.php?id=61589830914631" aria-label="Facebook" target="_blank" rel="noreferrer"
                  className="text-white/60 hover:text-white transition-colors">
                  <Facebook size={16} />
                </a>
              </div>
            </div>
          </div>

          {COLS.map(col => (
            <div key={col.title}>
              <h4 className="text-xs font-semibold text-white/60 tracking-widest uppercase mb-5">
                {col.title}
              </h4>
              <ul className="space-y-3">
                {col.links.map(link => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-sm text-white/55 hover:text-white transition-colors duration-150"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-white/60">
            {t('footer.copyright', { year: new Date().getFullYear() })}
          </p>
        </div>
      </div>
    </footer>
  )
}
