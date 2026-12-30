export interface Link {
  title: string;
  href: string;
}

export interface ProfileData {
  name: string;
  meeting: string;
  avatar: string;
  lead: string;
  philosophy: string;
  toolkit: string[];
  links: Link[];
  socials: Link[];
}

export const profileData: ProfileData = {
  name: "Jordi Dimas",
  meeting: "https://cal.com/jordidimass",
  avatar: "/avatar.webp",
  lead: "software developer with a deep fascination for physics, systems theory, and the intricate world of computer science.",
  philosophy: "i believe in the power of continuous learning and the beauty of elegant solutions. every line of code is an opportunity to create something meaningful, and every project is a chance to push the boundaries of what's possible.",
  toolkit: ["typescript", "rust", "react", "next.js", "node.js", "aws", "gcp", "shadcn/ui", "git"],
  links: [
    { title: "unsplash", href: "https://unsplash.com/@jordidimass" },
    { title: "VSCO gallery", href: "https://vsco.co/jordidimass/gallery" },
    { title: "some repos", href: "https://github.com/jordidimass?tab=repositories" },
    { title: "book reviews", href: "https://goodreads.com/jordidimass" },
    { title: "music journey", href: "https://last.fm/user/jordidimass" },
    { title: "spotify playlist", href: "https://open.spotify.com/user/jordidimass/playlists" },
    { title: "letterboxd", href: "https://letterboxd.com/jordidimass/" },
    { title: "telegram", href: "https://t.me/jordidimass" }
  ],
  socials: [
    { title: "X", href: "https://X.com/jordidimass" },
    { title: "LinkedIn", href: "https://www.linkedin.com/in/jordidimass/" },
    { title: "GitHub", href: "https://github.com/jordidimass" },
    { title: "Hugging Face", href: "https://huggingface.co/jordidimass" }
  ]
};
