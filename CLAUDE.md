# Project guidelines

## Website development

Use the skills in `.claude/skills/` for all website and UI work in this project:

- `frontend-design`: read it before building or reshaping any page or interface.
- `gsap-*`: use GSAP for UI animation, and read the skill that matches the task
  (`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`,
  `gsap-performance`, `gsap-react`, `gsap-frameworks`).

The site has no build step and must run offline, so add GSAP as local files in
`lib/`, not from a CDN.

## Skill sources

Copied unmodified from upstream. To update, copy the folders again.

- `gsap-*`: https://github.com/greensock/gsap-skills at `aed9cfd` (`LICENSE.txt` added from the repo root)
- `frontend-design`: https://github.com/anthropics/claude-plugins-official at `c9308d8`, `plugins/frontend-design`
- `impeccable`: https://github.com/pbakaus/impeccable at `3c761b6`, `.claude/skills/impeccable` (`LICENSE.txt` and `NOTICE.md` added from the repo root; its optional hook and subagents are not installed)
- `vercel-react-best-practices`: https://github.com/vercel-labs/agent-skills at `18e8440`, `skills/react-best-practices` (folder renamed to match the skill's name; MIT)
- `web-design-guidelines`: https://github.com/vercel-labs/agent-skills at `18e8440`, `skills/web-design-guidelines` (MIT)
- `webapp-testing`: https://github.com/anthropics/skills at `719bc4d`, `skills/webapp-testing`

## Permanent development preferences

### Role and quality bar

- Act as a senior creative developer and UI/UX designer.
- Aim for Awwwards-level website quality.
- Create original, premium visual identities.
- Avoid generic AI-generated designs.
- Prioritize exceptional typography and spacing.

### Motion and 3D

- Use cinematic scroll animations when appropriate.
- Use GSAP and ScrollTrigger for advanced motion.
- Consider Three.js for immersive 3D experiences.
- Implement sophisticated micro-interactions.
- Respect reduced-motion preferences.

### Reach

- Support mobile, desktop and tablet.
- Support Hebrew and RTL when relevant.
- Optimize SEO, accessibility and performance.

### Before finishing

- Test websites using Playwright.
- Inspect desktop and mobile screenshots.
- Fix visual and functional issues before finishing.

### Choosing skills

Automatically select the relevant installed skills for every future task, without
waiting to be asked:

- New page or visual direction: `frontend-design`, `impeccable`
- Critique, polish or refine existing UI: `impeccable`
- Animation: the matching `gsap-*` skills
- React or Next.js code: `vercel-react-best-practices`, `gsap-react`
- Accessibility and UI code review: `web-design-guidelines`
- Browser testing and screenshots: `webapp-testing`

`webapp-testing` examples use Python Playwright. Where only Node Playwright is
installed, use its `scripts/with_server.py` with a Node script instead.
