# Demo Video Script (target ≤ 6 min, must show the approval gate)

**Recording:** screen + voice, 1280×720+. Arabic voice-over (subtitles optional).

## 0) Intro (20s)
- "أنا من فريق Ultimate Team، مسار 04 — المنشآت الصغيرة والمتوسطة."
- "المشكلة: البائع الصغير يجمّد رأس ماله في بضاعة راكدة ولا يملك وقت/خبرة لتسويقها."
- "حلّنا: وكيل ذكي يجد الراكد، يقترح خصماً آمناً لا يقل عن التكلفة، يولّد الإعلان من صورة المنتج،
  ولا ينفّذ شيئاً قبل موافقة صاحب المتجر — ثم يُحدّث السعر ويَنشر فعلياً."

## 1) Overview (25s)
- Show **نظرة عامة**: عدد المنتجات، عدد الراكد، السيولة المجمّدة.
- "أرقام حقيقية من قاعدة البيانات، وليست جاهزة."

## 2) Inventory (20s)
- Show **Inventory** table, filter "راكد فقط", days-stagnant column. Note the frozen cash.

## 3) Run the agent (60–90s)
- Go to **تشغيل الوكيل**, keep default goal, press **شغّل الوكيل**.
- While it runs: "الوكيل يختار الأدوات بنفسه: يبحث عن الراكد، يقرأ المنتج، يولّد نصاً بصرياً،
  ثم يقترح خصماً يحترم أرضية التكلفة."
- Show the step/tool stream; call out the proposed SKU and the **cost floor** in effect.

## 4) The approval gate (KEY) (60–90s)
- Open **الموافقات**: pending card with product, old → new price, discount %, post text.
- Say clearly: "الوكيل **لا يستطيع** تغيير السعر ولا النشر — فقط يقترح."
- Press **موافقة وتنفيذ** → show success and the resulting artifact.
- (Optional) show a **reject** on a second proposal: "بضغطة، يرفض البائع ولا يتغيّر شيء."

## 5) Proof of real effect (45s)
- Open **المنشور / Published** → the offer page `/published/<id>` (product, old/new price, offer validity).
- Show the **Inventory** price now equals the new price (before ≈ old, after = new). "هذا تغيير فعلي في القاعدة."
- (If configured) mention the **real Bluesky** post.

## 6) Architecture + honesty (45s)
- One slide/diagram: Next.js + Vercel AI SDK + AMD DeepSeek (vision+tools; tokenharbor optional) + SQLite + MCP-style tools + publisher.
- "قناة النشر الخارجية هي Bluesky (مجانية). إنستغرام/فيسبوك يحتاجان مراجعة تطبيق، وانستغرام ليس لديه طبقة مجانية.
  لذلك الأساس هو تحديث السعر المُتحقَّق منه + صفحة العرض، مع دعم نشر حقيقي اختياري."
- "البيانات **تركيبية**، بدون أي بيانات شخصية، والمفاتيح خارج الكود."

## 7) Close (15s)
- "جاهزون لأسئلتكم، والمراجعة المباشرة."

**Do not:** show real keys or PII on screen.
