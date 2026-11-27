import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { gsap, MOTION_EASE, NO_PREFERENCE_MOTION_QUERY, prefersReducedMotion, useGSAP } from '@/lib/motion';

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 320);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useGSAP(
    () => {
      const el = wrapperRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(NO_PREFERENCE_MOTION_QUERY, () => {
        gsap.to(el, {
          autoAlpha: visible ? 1 : 0,
          y: visible ? 0 : 12,
          duration: visible ? 0.22 : 0.15,
          ease: MOTION_EASE.enter,
          overwrite: 'auto',
        });
      });

      if (prefersReducedMotion()) {
        gsap.set(el, { autoAlpha: visible ? 1 : 0, y: 0 });
      }
    },
    { scope: wrapperRef, dependencies: [visible] },
  );

  const handleClick = () => {
    if (prefersReducedMotion()) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    gsap.to(window, {
      scrollTo: 0,
      duration: 0.45,
      ease: MOTION_EASE.enter,
      overwrite: 'auto',
    });
  };

  return (
    <div
      ref={wrapperRef}
      className="fixed bottom-5 right-5 z-20 opacity-0 invisible"
      aria-hidden={!visible}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            tabIndex={visible ? 0 : -1}
            aria-label="Lên đầu trang"
            onClick={handleClick}
            className="size-10 rounded-full border-[var(--border-strong)] bg-[var(--card)]/95 shadow-[var(--shadow-popover)] backdrop-blur-sm hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <ArrowUp className="size-4" strokeWidth={2} />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left">Lên đầu trang</TooltipContent>
      </Tooltip>
    </div>
  );
}
