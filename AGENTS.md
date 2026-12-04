<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Kod xaritasi (graphify)

Token tejash uchun kod bo'yicha savollarda avval graphify grafidan foydalaning, butun fayllarni o'qishdan oldin.

- Graf yo'q bo'lsa (`graphify-out/graph.json`), quring — LLM ishlatmaydi, ~10 soniya:
  `python3 -c "import graphify" 2>/dev/null || pip install -q graphifyy==0.9.126 --break-system-packages; graphify update .`
- So'rovlar: `graphify query "<savol>" --budget 1500`, `graphify explain "<Belgi>"`, `graphify path "A" "B"`, `graphify affected "<Belgi>"`.
- Umumiy tuzilma: `graphify-out/GRAPH_REPORT.md`.
- Kod o'zgargandan keyin: `graphify update .`. `graphify-out/` gitga qo'shilmaydi.
- Grafda topilganni tahrirlashdan oldin tegishli fayl qismini baribir o'qing — graf faqat yo'l ko'rsatadi.
- `/graphify` to'liq rejimi hujjat va rasmlar uchun subagentlar ishga tushiradi va token sarflaydi; kod uchun `graphify update .` yetarli.
