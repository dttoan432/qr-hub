import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { gsap, MOTION_EASE, prefersReducedMotion } from '@/lib/motion';

interface HeaderProps {
  onAddClick: () => void;
}

export function Header({ onAddClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      setScrolled(y > 8);

      const bar = progressBarRef.current;
      if (!bar) return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 16) {
        bar.style.opacity = '0';
        bar.style.transform = 'scaleX(0)';
        return;
      }
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      bar.style.opacity = ratio > 0.005 ? '1' : '0';
      bar.style.transform = `scaleX(${ratio})`;
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const handleBrandClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (window.scrollY <= 4) return;
    event.preventDefault();
    if (prefersReducedMotion()) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      gsap.to(window, { scrollTo: 0, duration: 0.42, ease: MOTION_EASE.enter, overwrite: 'auto' });
    }
  };

  return (
    <header
      className={[
        'sticky top-0 z-30 border-b bg-[#eef3ff]/70 backdrop-blur-[12px] transition-[border-color,box-shadow] duration-150',
        scrolled ? 'border-[#cbd7e8] shadow-[0_1px_10px_-6px_rgba(15,27,45,0.16)]' : 'border-transparent',
      ].join(' ')}
    >
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <a
          href="#main"
          onClick={handleBrandClick}
          aria-label="QR Hub — Về đầu trang"
          className="inline-flex items-center gap-2.5 rounded-[10px] py-1 text-[var(--foreground)] no-underline transition-opacity duration-150 hover:opacity-85"
        >
          <span
            aria-hidden="true"
            className="relative inline-flex size-8 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#2f6bff] to-[#1239c9] font-semibold tracking-tight text-white shadow-[0_4px_12px_-4px_rgba(31,94,255,0.55)]"
          >
            Q
            <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-[#eef3ff] bg-[var(--spark)]" />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.02em]">
            QR <span className="font-normal text-[var(--muted-foreground)]">Hub</span>
          </span>
        </a>

        <Button id="btnAddQR" onClick={onAddClick} size="default" className="h-11 shrink-0 sm:h-10">
          <Plus className="size-4" strokeWidth={2.2} />
          <span>Thêm mã QR</span>
        </Button>
      </div>

      <div
        ref={progressBarRef}
        aria-hidden="true"
        className="header-scroll-progress pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-[var(--primary)] opacity-0 transition-opacity duration-150"
        style={{ transform: 'scaleX(0)' }}
      />
    </header>
  );
}
