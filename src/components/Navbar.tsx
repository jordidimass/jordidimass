'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import SiteMark from '@/components/ui/SiteMark';

const navItems = [
  { name: 'blog', href: '/blog' },
  { name: 'gallery', href: '/gallery' },
  { name: 'craft', href: '/craft' },
  { name: 'about', href: '/about' },
];

export default function Navbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [markPressed, setMarkPressed] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const markTimer = useRef<number | null>(null);

  function spinMark() {
    if (document.documentElement.dataset.motion === "off") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setMarkPressed(true);
    if (markTimer.current) window.clearTimeout(markTimer.current);
    markTimer.current = window.setTimeout(() => setMarkPressed(false), 300);
  }

  useEffect(() => () => {
    if (markTimer.current) window.clearTimeout(markTimer.current);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (document.documentElement.hasAttribute('data-scroll-locked')) return;
      const next = window.scrollY > 50;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <nav
      ref={navRef}
      data-scrolled={isScrolled && !isOpen ? '' : undefined}
      className={`jd-nav fixed w-full top-0 transition-colors duration-300 ${
        isOpen ? 'z-[70]' : 'z-50'
      } ${
        isScrolled && !isOpen
          ? 'bg-brand-bg/40 backdrop-blur-sm'
          : 'bg-transparent'
      }`}
    >
      <div className="jd-nav-frame max-w-2xl mx-auto px-6 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link
              href="/"
              className="flex-shrink-0 group"
              aria-label="Home"
              title="Home"
              data-pressed={markPressed ? "true" : undefined}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                spinMark();
              }}
              onKeyDown={(event) => {
                if (event.repeat) return;
                if (event.key !== "Enter" && event.key !== " ") return;
                spinMark();
              }}
            >
              <SiteMark size={32} className="jd-home-mark" />
            </Link>
          </div>
          <div className="hidden md:block">
            <div className="ml-10 flex items-center space-x-4" data-nav-words>
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={pathname === item.href ? 'page' : pathname?.startsWith(`${item.href}/`) ? 'true' : undefined}
                  className="jd-nav-link text-brand-accent hover:text-brand-white px-3 py-2 rounded-md text-2xl font-medium font-serif"
                >
                  <span className="jd-roll">
                    <span data-label={item.name}>{item.name}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              data-nav-words
              className="relative z-50 w-8 h-8 flex items-center justify-center focus:outline-none"
              aria-label="Toggle Menu"
              aria-expanded={isOpen}
            >
              <span className="flex h-[20px] w-[20px] flex-col justify-between">
                <span className={`h-[2px] w-full bg-brand-white transition-transform duration-200 ${isOpen ? 'translate-y-[9px] rotate-45' : ''}`} />
                <span className={`h-[2px] w-full bg-brand-white transition-opacity duration-200 ${isOpen ? 'opacity-0' : ''}`} />
                <span className={`h-[2px] w-full bg-brand-white transition-transform duration-200 ${isOpen ? '-translate-y-[9px] -rotate-45' : ''}`} />
              </span>
            </button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div 
          className="jd-menu fixed inset-0 z-40 bg-brand-bg/40 backdrop-blur-sm shadow-lg md:hidden"
        >
          <div className="flex items-center justify-center min-h-screen">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setIsOpen(false)} 
                  className="jd-menu-link text-brand-accent hover:text-brand-white block px-3 py-2 rounded-md text-6xl font-medium text-center font-serif"
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
