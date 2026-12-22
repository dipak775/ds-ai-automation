import { useEffect } from 'react';

// Cards that start below the fold fade up once as they scroll into view. Cards already visible are never hidden,
// so nothing flashes on load, and nothing is hidden at all when the visitor prefers reduced motion.
const SELECTOR = '.feature-card, .about-info-card, .category-card, .course-card, .why-benefit-card, .step-card';

export default function useScrollReveal(dependency) {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    function scan() {
      try {
        document.querySelectorAll(SELECTOR).forEach((element) => {
          if (element.dataset.revealed) return;
          element.dataset.revealed = '1';
          if (element.getBoundingClientRect().top < window.innerHeight) return;
          const siblings = element.parentElement ? [...element.parentElement.children].indexOf(element) : 0;
          element.style.setProperty('--reveal-delay', `${Math.min(siblings, 5) * 70}ms`);
          element.classList.add('reveal');
          observer.observe(element);
        });
      } catch {
        // Revealing is only decoration; never let it break the page.
      }
    }

    scan();
    const mutations = new MutationObserver(() => window.requestAnimationFrame(scan));
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [dependency]);
}
