'use client';

import Link from 'next/link';
import Image from 'next/image';
import "@/lib/motionRuntime";
import { motion } from 'motion/react';
import Particles from '@/components/ui/particles';
import { LinkCard } from '@/components/link-card';
import { SocialIcons } from '@/components/social-icons';
import { profileData } from '@/config/profile';

export default function ConnectPage() {
  return (
    <div className="relative min-h-screen w-full">
      <div className="fixed inset-0 w-full h-screen">
        <Particles
          className="absolute inset-0 w-full h-full -z-10"
          quantity={450}
          staticity={10}
          ease={60}
        />
      </div>
      <div className="relative flex mx-auto items-center justify-start flex-col w-full min-h-screen px-8 max-w-2xl z-10 pt-24 md:pt-4 pb-4"> 
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Link href="/matrix">
            <Image
              className="rounded-full cursor-pointer hover:scale-105 transition-transform duration-200"
              alt={profileData.name}
              src={profileData.avatar}
              width={120}
              height={120}
              priority
              unoptimized
            />
          </Link>
        </motion.div>
        <motion.h1 
          className="font-bold mt-4 mb-8 text-xl text-brand-accent font-serif"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          {profileData.name}
        </motion.h1>
        <motion.div 
          className="flex flex-col items-center space-y-4 w-full max-w-md"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {profileData.links.map((link) => (
            <LinkCard key={link.href} {...link} />
          ))}
        </motion.div>
        <motion.div 
          className="mt-8 flex justify-center w-full"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
        >
          <SocialIcons socials={profileData.socials} />
        </motion.div>
      </div>  
    </div>
  );
}
