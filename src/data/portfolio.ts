/** Screenshots live in /public/images and are served from the site root. */
const img = (file: string) => `${import.meta.env.BASE_URL}images/${file}`;

export type SceneKind = "portrait" | "workspace" | "cards" | "charts" | "receipt";

export interface ProjectShot {
  src: string;
  alt: string;
}

export interface Project {
  url: string;
  shots: ProjectShot[];
}

export interface Stage {
  id: string;
  /** Short label shown on the bottom timeline scrubber. */
  label: string;
  /** Big extruded-style lettering that sits on the podium ring. */
  ringText: string;
  period: string;
  title: string;
  org: string;
  blurb: string;
  scene: SceneKind;
  /** True when the scene should carry the orange accent particles. */
  accent: boolean;
  project?: Project;
}

export const profile = {
  name: "Aaditya Singh",
  role: "Developer",
  headline: "Developer. I build things for the web.",
  intro:
    "I write code for the web — interfaces, APIs, and the glue in between. Below are the projects I have built.",
};

export const contacts = {
  email: "aaditya1112339@gmail.com",
  links: [
    { label: "GitHub", href: "https://github.com/aaditya1112339-droid" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/aaditya-singh-9abb21456" },
    { label: "Gmail", href: "mailto:aaditya1112339@gmail.com" },
  ],
};

export const stages: Stage[] = [
  {
    id: "hi",
    label: "Hi",
    ringText: "AADITYA SINGH",
    period: "",
    title: "",
    org: "",
    blurb:
      "I write code for the web — interfaces, APIs, and the glue in between. Below are the projects I have built.",
    scene: "portrait",
    accent: false,
  },
  {
    id: "watch24",
    label: "Watch24",
    ringText: "WATCH24",
    period: "Project 01",
    title: "Watch24",
    org: "News collection site",
    blurb:
      "A news collection site that gathers stories in one place, with map coverage showing where the news is happening.",
    scene: "charts",
    accent: true,
    project: {
      url: "https://watch24-tun8.onrender.com/",
      shots: [
        {
          src: img("watch24-map.jpg"),
          alt: "Watch24 global situation map with regional headlines and alerts",
        },
        {
          src: img("watch24-headlines.jpg"),
          alt: "Watch24 live map above news headlines and story cards",
        },
        {
          src: img("watch24-publishers.jpg"),
          alt: "Watch24 admin console with publisher records",
        },
        {
          src: img("watch24-sources.jpg"),
          alt: "Watch24 global sources and coverage monitor",
        },
      ],
    },
  },
  {
    id: "spyder-ai",
    label: "Spyder AI",
    ringText: "SPYDER AI",
    period: "Project 02",
    title: "Spyder AI",
    org: "AI workspace",
    blurb:
      "An AI workspace with dedicated tools for chat, coding, study, and working with files and documents.",
    scene: "workspace",
    accent: true,
    project: {
      url: "https://spyder.free.je/",
      shots: [
        {
          src: img("spyder-workspace.jpg"),
          alt: "Spyder AI workspace with chat, coding, study, and file tools",
        },
        {
          src: img("spyder-settings.jpg"),
          alt: "Spyder AI settings with connected accounts and keyboard shortcuts",
        },
      ],
    },
  },
  {
    id: "sarvaverse",
    label: "Sarvaverse",
    ringText: "SARVAVERSE",
    period: "Project 03",
    title: "Sarvaverse",
    org: "Book selling platform",
    blurb: "A book selling platform where readers can browse books and buy them online.",
    scene: "cards",
    accent: false,
    project: {
      url: "https://sarvaverse.page.gd/",
      shots: [
        {
          src: img("sarvaverse-bookstore.jpg"),
          alt: "Sarvaverse bookstore home page with books for sale",
        },
        {
          src: img("sarvaverse-dashboard.jpg"),
          alt: "Sarvaverse sales dashboard with revenue charts and category breakdown",
        },
      ],
    },
  },
  {
    id: "receipta",
    label: "Receipta",
    ringText: "RECEIPTA",
    period: "Project 04",
    title: "Receipta",
    org: "AI invoice & receipt platform",
    blurb:
      "An AI-powered invoice and receipt platform that makes bookkeeping easier: upload a receipt, extract the details with AI, verify the math, and export organized financial records.",
    scene: "receipt",
    accent: true,
    project: {
      url: "https://receipta-1.onrender.com/",
      shots: [
        {
          src: img("receipta-dashboard.jpg"),
          alt: "Receipta dashboard with total spend, monthly budget, category breakdown and recent invoices",
        },
        {
          src: img("receipta-extracted-fields.jpg"),
          alt: "Receipta invoice view with AI-extracted vendor, date, totals and arithmetic checks",
        },
        {
          src: img("receipta-line-items.jpg"),
          alt: "Receipta extracted line items table with quantities, unit prices and totals",
        },
      ],
    },
  },
  {
    id: "next",
    label: "Next",
    ringText: "MORE SOON",
    period: "Coming soon",
    title: "More projects on the way",
    org: "In progress",
    blurb: "New projects will land here as they ship. Say hello if you want to build something together.",
    scene: "portrait",
    accent: false,
  },
];
