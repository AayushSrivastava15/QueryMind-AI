import { useEffect, useState } from "react";

export function useScrolled(threshold = 24): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = (event?: Event) => {
      const target = event?.target;
      if (target instanceof HTMLElement) {
        setScrolled(target.scrollTop > threshold || window.scrollY > threshold);
        return;
      }
      setScrolled(window.scrollY > threshold);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", onScroll, { capture: true });
  }, [threshold]);

  return scrolled;
}
