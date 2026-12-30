"use client";
import { motion } from "motion/react";
import { LinkCard } from '@/components/link-card';
import { SocialIcons } from '@/components/social-icons';
import { profileData } from '@/config/profile';
import { EASE_OUT } from '@/lib/motion';

interface Skill {
  name: string;
  category: string;
}

export default function LegacyAbout() {
  const skills: Skill[] = [
    { name: "typescript", category: "languages" },
    { name: "rust", category: "languages" },
    { name: "react", category: "frontend" },
    { name: "next.js", category: "frontend" },
    { name: "node.js", category: "backend" },
    { name: "aws - gcp", category: "cloud" },
    { name: "shadcn/ui", category: "design" },
    { name: "git", category: "tools" },
  ];

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-brand-bg text-brand-accent pt-24 pb-24 px-8">
      <div className="max-w-4xl mx-auto space-y-16">
        {/* intro section */}
        <section className="space-y-6">
          <h1 className="text-4xl font-light tracking-widest font-serif text-brand-accent">
            jordi dimas
          </h1>
          <p className="text-2xl font-light leading-relaxed">
            software developer from guatemala, with a deep fascination for physics, 
            systems theory, and the intricate world of computer science.
          </p>
        </section>

        {/* philosophy section */}
        <motion.section
          initial={{ y: 8 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: EASE_OUT }}
          className="space-y-6"
        >
          <h2 className="text-2xl font-light tracking-widest font-serif text-brand-accent">philosophy</h2>
          <p className="text-xl font-light leading-relaxed">
            i believe in the power of continuous learning and the beauty of elegant solutions. 
            every line of code is an opportunity to create something meaningful, 
            and every project is a chance to push the boundaries of what's possible.
          </p>
        </motion.section>

        {/* skills section */}
        <motion.section
          initial={{ y: 8 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.3, delay: 0.1, ease: EASE_OUT }}
          className="space-y-6"
        >
          <h2 className="text-2xl font-light tracking-widest font-serif text-brand-accent">current toolkit</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {skills.map((skill, index) => (
              <motion.div
                key={skill.name}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, delay: 0.1 + index * 0.05, ease: EASE_OUT }}
                className="group"
              >
                <div 
                   className="p-4 border border-brand-muted rounded-lg transition-colors duration-200
                           hover:bg-brand-muted hover:text-brand-subtle cursor-pointer jd-pressable"
                >
                  <p className="text-center font-light">{skill.name}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* contact/collaboration section */}
        <motion.section
          initial={{ y: 8 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.3, delay: 0.15, ease: EASE_OUT }}
          className="space-y-6"
        >
          <h2 className="text-2xl font-light tracking-widest font-serif text-brand-accent">let's build together</h2>
          <p className="text-xl font-light leading-relaxed">
            i'm always open to collaborating on innovative projects and connecting with 
            fellow developers who share a passion for crafting exceptional digital experiences.
          </p>
          
          {/* New button section */}
          <div className="mt-8">
            <h3 className="text-xl font-light tracking-widest mb-4 font-serif text-brand-accent">let's chat</h3>
            <a 
              href="https://cal.com/jordidimass" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-block px-6 py-3 text-brand-accent bg-transparent border-2 border-brand-muted 
                       rounded-lg hover:bg-brand-muted hover:text-brand-subtle transition-colors duration-200 jd-pressable"
            >
              book a meeting
            </a>
          </div>
        </motion.section>

        <section className="flex flex-col items-center">
          {profileData.links.map((link) => (
            <LinkCard key={link.href} {...link} />
          ))}
          <SocialIcons socials={profileData.socials} />
        </section>
      </div>
    </div>
  );
}
