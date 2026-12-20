import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { contacts, profile, stages } from "@/data/portfolio";

const SCENE_KINDS = new Set(["portrait", "workspace", "cards", "charts", "receipt"]);

describe("portfolio timeline content", () => {
  it("shows the name as the role the portfolio is built around", () => {
    expect(profile.name).toBe("Aaditya Singh");
    expect(profile.role).toBe("Developer");
  });

  it("gives every timeline stop a unique scrubber label and podium lettering", () => {
    const labels = stages.map((s) => s.label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const stage of stages) {
      expect(stage.label.trim().length).toBeGreaterThan(0);
      expect(stage.ringText.trim().length).toBeGreaterThan(0);
      expect(SCENE_KINDS.has(stage.scene)).toBe(true);
    }
  });

  it("opens on the intro stop and keeps the project stops fully described", () => {
    expect(stages[0]?.id).toBe("hi");
    expect(stages[0]?.period).toBe("");

    for (const stage of stages.slice(1)) {
      expect(stage.period.trim().length).toBeGreaterThan(0);
      expect(stage.title.trim().length).toBeGreaterThan(0);
      expect(stage.org.trim().length).toBeGreaterThan(0);
      expect(stage.blurb.trim().length).toBeGreaterThan(0);
    }
  });

  it("lists the four real projects in Aaditya's requested order", () => {
    expect(stages.slice(1, 5).map((s) => s.title)).toEqual([
      "Watch24",
      "Spyder AI",
      "Sarvaverse",
      "Receipta",
    ]);
  });

  it("uses the supplied live project links and screenshot counts", () => {
    const projects = stages.slice(1, 5).map((s) => s.project);
    expect(projects.map((project) => project?.url)).toEqual([
      "https://watch24-tun8.onrender.com/",
      "https://spyder.free.je/",
      "https://sarvaverse.page.gd/",
      "https://receipta-1.onrender.com/",
    ]);
    expect(projects.map((project) => project?.shots.length)).toEqual([4, 2, 2, 3]);
  });

  it("uses the supplied contact links, including Gmail instead of Instagram", () => {
    expect(contacts.links.map((link) => link.label)).toEqual(["GitHub", "LinkedIn", "Gmail"]);
    expect(contacts.links[2]?.href).toBe("mailto:aaditya1112339@gmail.com");
    for (const link of contacts.links) {
      expect(link.href.startsWith("https://") || link.href.startsWith("mailto:")).toBe(true);
    }
  });

  it("ships every project screenshot inside public/images", () => {
    for (const stage of stages) {
      for (const shot of stage.project?.shots ?? []) {
        const file = resolve(process.cwd(), "public", shot.src.replace(/^\//, ""));
        expect(existsSync(file), `${shot.src} is missing from /public`).toBe(true);
      }
    }
  });
});
