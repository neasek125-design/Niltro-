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
