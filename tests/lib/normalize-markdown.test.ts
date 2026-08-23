import { normalizeMarkdown } from '@/lib/markdown/normalize-markdown';

describe('normalizeMarkdown utility', () => {
  it('heals bare unfenced mermaid blocks', () => {
    const raw = `
## Flowchart
mermaid
graph TD
A[ورودی] --> B[پردازش]
B --> C[خروجی]

## Next Section
Some content.
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain('```mermaid\ngraph TD\nA[ورودی] --> B[پردازش]\nB --> C[خروجی]\n```');
  });

  it('heals bare unfenced sequenceDiagram blocks', () => {
    const raw = `
mermaid
sequenceDiagram
autonumber
actor Writer as نویسنده
participant AI as هوش مصنوعی
Writer->>AI: ارسال داده
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain('```mermaid\nsequenceDiagram\nautonumber\nactor Writer as نویسنده\nparticipant AI as هوش مصنوعی\nWriter->>AI: ارسال داده\n```');
  });

  it('heals bare unfenced math blocks', () => {
    const raw = `
معادله زیر را بررسی کنید:

math
V_{\\text{Content}} = \\frac{Q_{\\text{Insight}} \\times E_{\\text{Experience}}}{T_{\\text{Drafting}}} \\times A_{\\text{Brand}}

که در آن:
* $V$: ارزش
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain('```math\nV_{\\text{Content}} = \\frac{Q_{\\text{Insight}} \\times E_{\\text{Experience}}}{T_{\\text{Drafting}}} \\times A_{\\text{Brand}}\n```');
  });

  it('cleans accidental escaped brackets, equals, and underscores', () => {
    const raw = `\\:::warning \\= test`;
    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toBe(':::warning = test');
  });

  it('preserves code snippets inside fenced blocks without mutating them', () => {
    const raw = `
Here is an example snippet:

\`\`\`markdown
:::tip[Example]
Content inside code fence
:::
\`\`\`
`;
    const normalized = normalizeMarkdown(raw, { transformAdmonitions: true });
    expect(normalized).toContain('```markdown\n:::tip[Example]\nContent inside code fence\n:::\n```');
    expect(normalized).not.toContain('<div class="admonition-callout"');
  });

  it('escapes quotes in admonition titles properly', () => {
    const raw = `
:::tip[نکته "طلایی" و مهم]
محتوا
:::
`;
    const normalized = normalizeMarkdown(raw, { transformAdmonitions: true });
    expect(normalized).toContain('data-title="نکته &quot;طلایی&quot; و مهم"');
  });

  it('preserves tables with empty first cell without mistaking them for title banners', () => {
    const raw = `
┌───────┬───────┐
│       │ Col 2 │
├───────┼───────┤
│ Val 1 │ Val 2 │
└───────┴───────┘
`;
    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain('|  | Col 2 |');
    expect(normalized).toContain('| --- | --- |');
    expect(normalized).not.toContain('**Col 2**');
  });

  it('normalizes unescaped colons and bracketed admonition titles', () => {
    const raw = `
\\:::warning ایستگاه بازرسی انسانی
متن هشدار مهم
\\:::
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain(':::warning[ایستگاه بازرسی انسانی]\nمتن هشدار مهم\n:::');
  });

  it('transforms admonitions to html for rehypeRaw and converts inner markdown links', () => {
    const raw = `
:::tip[دوره آموزشی پیشنهادی مرتبط]
برای یادگیری گام‌به‌گام و تسلط بر این مبحث، سرفصل‌های [آموزش ریاضی هفتم](/courses/math-7) را مشاهده کنید.
:::
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: true });
    expect(normalized).toContain('<div class="admonition-callout" data-type="tip" data-title="دوره آموزشی پیشنهادی مرتبط">');
    expect(normalized).toContain('<a href="/courses/math-7">آموزش ریاضی هفتم</a>');
  });

  it('converts markdown links inside existing raw HTML admonition callout divs', () => {
    const raw = `
<div class="admonition-callout" data-type="tip" data-title="دوره آموزشی پیشنهادی مرتبط">
  برای یادگیری گام‌به‌گام و تسلط بر این مبحث، سرفصل‌های [آموزش ریاضی هفتم؛ مفهومی، ساده و قدم‌به‌قدم](/courses/math-7) را مشاهده کنید.
</div>
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: true });
    expect(normalized).toContain('<a href="/courses/math-7">آموزش ریاضی هفتم؛ مفهومی، ساده و قدم‌به‌قدم</a>');
  });

  it('converts ASCII bordered boxes to GFM markdown tables', () => {
    const raw = `
┌────────────────────────────────────────────────────────┐
│               سنگر تمایز انسانی (The Human Moat)        │
├────────────────────────────┬───────────────────────────┤
│   حذف نشانگرهای متنی AI    │ جایگزینی لحن اصیل و بومی   │
│   (در جهان امروز، شایان ذکر...)  │ (ضرب‌آهنگ زنده، بیان رسا)  │
├────────────────────────────┼───────────────────────────┤
│   حذف استعاره‌های کلیشه‌ای │ افزودن تجارب شکست و موفقیت│
│   (مانند چاقوی دو لبه...)  │ پروژه‌های واقعی درون‌سازمانی│
└────────────────────────────┴───────────────────────────┘
`;

    const normalized = normalizeMarkdown(raw, { transformAdmonitions: false });
    expect(normalized).toContain('| حذف نشانگرهای متنی AI | جایگزینی لحن اصیل و بومی |');
    expect(normalized).toContain('| --- | --- |');
    expect(normalized).toContain('| حذف استعاره‌های کلیشه‌ای | افزودن تجارب شکست و موفقیت |');
  });
});
