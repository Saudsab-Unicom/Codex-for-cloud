<div dir="rtl">

# الواجهة العربية لـ Claude Code

إضافة تعرض أجزاء من واجهة Claude Code بالعربية ومن اليمين لليسار. لا تعدّل التطبيق نفسه، وتستطيع إيقافها في أي وقت.

## ما الذي تعرّبه

| الجزء | مثال | أين يظهر |
| --- | --- | --- |
| صفوف الأدوات | `قرأ src/app.ts` | الطرفية، سطح المكتب، VS Code، الجوال |
| ملخص مجموعة الأدوات | `قرأ 3 ملفات، شغّل أمرين` | الطرفية، سطح المكتب، VS Code، الجوال |
| ردود Claude | يرد بالعربية ما لم تكتب بلغة أخرى | كل مكان |
| مؤشر العمل | `يفكّر…` | الطرفية، سطح المكتب، VS Code |
| التلميحات أسفل مربع الكتابة | `esc للإيقاف` | الطرفية، سطح المكتب، الجوال |
| أسماء خيارات `/config` | `المظهر (Theme)` | الطرفية |
| شرح الأوامر الشائعة عند كتابة `/` | `يلخّص ما سبق ليفرّغ مساحة` | حيث تظهر قائمة الأوامر |
| شرح طلب الإذن، ومدة الرد، والمثال في المربع الفارغ | `استغرق 1 د و4 ث` | الطرفية |

في التطبيقات، اضغط الصف العربي لعرض الصف الأصلي بتفاصيله. وفي الطرفية استخدم `ctrl+o`.

## دليل الخيارات

اكتب `/arabic guide` لتفتح لوحة فيها كل خيار وبجانبه «ملاحظة». مرّر الماوس عليها لتقرأ ماذا يفعل الخيار وبماذا يفيدك، أو اضغطها ليبقى الشرح ظاهرًا (وهذا ما تستخدمه على الجوال). تفتح اللوحة وحدها أول مرة فقط.

الشرح يظهر في هذه اللوحة، أما قائمة `/config` فتعرض الأسماء العربية دون الشرح.

## ما الذي لا تستطيع تعريبه

إعدادات تطبيق Claude نفسه وقوائمه وشريطه الجانبي وأزرار الأذونات تبقى بلغة التطبيق، لأن نظام الإضافات لا يسمح بتغييرها.

## التثبيت

في الطرفية:

</div>

```bash
claude plugin marketplace add saudsab-unicom/codex-for-cloud
```

```bash
claude plugin install arabic-interface@openai-codex
```

<div dir="rtl">

## التشغيل والإيقاف

اكتب `/arabic off` للإيقاف و`/arabic on` للتشغيل. يُحفظ اختيارك للجلسات القادمة.

## تصحيح الترجمة

شرح الخيارات والأوامر في `hooks/notes.ts`، وبقية النصوص في `hooks/strings.ts`. بعد التعديل شغّل الاختبارات:

</div>

```bash
claude plugin test plugins/arabic-interface
```

## In English

Draws Claude Code's tool rows, status line words, prompt hints and permission explanations in Arabic, right to left, and asks Claude to reply in Arabic. `/arabic guide` opens a panel that explains each setting and common command in plain Arabic when you hover its note. `/config` rows get Arabic names. The app's own settings, menus, sidebar and permission buttons are outside what a plugin can change and stay as they are. `/arabic on` and `/arabic off` switch it. Unofficial; not made by Anthropic.
