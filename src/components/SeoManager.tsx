import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { portfolioApi } from '../lib/portfolio';

function setMeta(name: string, content: string, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    if (property) element.setAttribute('property', name);
    else element.setAttribute('name', name);
    document.head.appendChild(element);
  }
  element.content = content;
}

export const SeoManager: React.FC = () => {
  const { config } = useApp();
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    const pageKey = pathname === '/' ? 'home'
      : pathname.startsWith('/team') ? 'team'
      : pathname.startsWith('/about') ? 'about'
      : pathname.startsWith('/contact') ? 'contact'
      : null;
    const page = pageKey ? config.seo_pages?.[pageKey] : undefined;
    const title = page?.title || config.seo_default_title || config.site_name;
    const description = page?.description || config.seo_default_description || config.site_tagline;
    const image = (pageKey === 'home' ? config.seo_pages?.home?.og_image : '') || config.seo_default_og_image || '';

    const privateRoute = pathname.startsWith('/admin') || pathname.startsWith('/member');
    document.title = title;
    setMeta('description', description);
    setMeta('robots', privateRoute ? 'noindex, nofollow' : 'index, follow');
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = window.location.origin + pathname;
    setMeta('og:type', 'website', true);
    setMeta('og:title', title, true);
    setMeta('og:description', description, true);
    setMeta('og:url', window.location.href, true);
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', title);
    setMeta('twitter:description', description);
    setMeta('og:image', image, true);
    setMeta('twitter:image', image);

    if (config.favicon_url) {
      let favicon = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.rel = 'icon';
        document.head.appendChild(favicon);
      }
      favicon.href = config.favicon_url;
    } else {
      document.head.querySelector('link[rel="icon"]')?.remove();
    }

    const projectSlug = pathname.startsWith('/projects/') ? pathname.split('/')[2] : '';
    if (!privateRoute && projectSlug) {
      portfolioApi.getProject(projectSlug).then((project) => {
        if (!active || !project || !project.is_published) return;
        const projectTitle = `${project.title} | ${config.site_name}`;
        const projectDescription = project.short_description || project.full_description || description;
        document.title = projectTitle;
        setMeta('description', projectDescription);
        setMeta('og:type', 'article', true);
        setMeta('og:title', projectTitle, true);
        setMeta('og:description', projectDescription, true);
        setMeta('og:url', window.location.href, true);
        setMeta('twitter:title', projectTitle);
        setMeta('twitter:description', projectDescription);
        if (project.cover_url) {
          setMeta('og:image', project.cover_url, true);
          setMeta('twitter:image', project.cover_url);
        }
      }).catch(() => undefined);
    }
    setMeta('google-site-verification', !privateRoute ? config.google_search_console_code || '' : '');

    const measurementId = config.google_analytics_id?.trim();
    const existingAnalytics = document.getElementById('inspire-ga-script') as HTMLScriptElement | null;
    if (existingAnalytics?.dataset.measurementId !== measurementId || privateRoute) {
      existingAnalytics?.remove();
      document.getElementById('inspire-ga-init')?.remove();
      if (!privateRoute && measurementId && /^G-[A-Z0-9]+$/i.test(measurementId)) {
        const script = document.createElement('script');
        script.id = 'inspire-ga-script';
        script.dataset.measurementId = measurementId;
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
        document.head.appendChild(script);
        const inline = document.createElement('script');
        inline.id = 'inspire-ga-init';
        inline.text = `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${measurementId}');`;
        document.head.appendChild(inline);
      }
    }
    return () => { active = false; };
  }, [config, pathname]);

  return null;
};
