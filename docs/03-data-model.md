<div dir="rtl">

# نموذج البيانات

المصدر الكامل: [0001_init.sql](../migrations/0001_init.sql). اتشغل على PostgreSQL 16، واتجرب فيه: حد الجهازين، والإيقاف بعد اليوم التالت، والفتح بعد الدفع، والحركة العكسية، وترتيب الدفع، ومنع التعديل، واكتمال الاختيارات، وحساب الدرجة، وتأخير الرد.

الوثيقة دي بتشرح القرارات اللي مش واضحة من الـ SQL.

## العلاقات الأساسية

</div>

```mermaid
erDiagram
  cohorts ||--o{ enrollments : ""
  users ||--o{ enrollments : "student"
  users ||--o{ devices : ""
  enrollments ||--o{ installments : ""
  installments ||--o{ payments : ""
  enrollments ||--o{ primary_teachers : ""
  subjects ||--o{ chapters : ""
  chapters ||--o{ lessons : ""
  lessons ||--o{ topics : ""
  lessons ||--o{ class_sessions : "per teacher"
  lessons ||--o{ study_files : ""
  lessons ||--o{ questions : ""
  questions ||--|{ question_options : "5"
  exams ||--o{ attempts : ""
  attempts ||--|{ attempt_items : ""
  questions ||--o{ attempt_items : ""
  class_sessions ||--o{ attendance : ""
  class_sessions ||--o{ qa_questions : ""
  qa_questions ||--o{ qa_replies : ""
```

<div dir="rtl">

## قرارات مهمة

### الدرس غير الحصة

وصف المادة ونقط «هتتعلم إيه» في `subjects.summary` و`subjects.outcomes`. لو فاضيين، صفحة الكورس بتعرض النص الافتراضي من `src/lib/courses.ts`.

خانة «الحصة» في الإكسل معناها الدرس في المنهج. لو ربطنا الأسئلة بحصة مدرس معين، هنحتاج نكرر البنك مرتين. فالأسئلة وملف المذاكرة والامتحانات على `lessons`، والفيديو والحضور وأسئلة الطلبة على `class_sessions`.

### الإيقاف مش خانة

`enrollment_access` بيحسب الحالة من المدفوعات وقت الطلب. كده تسجيل الدفعة بيفتح الحساب فورًا، ولو الـ worker واقف محدش بياخد وقت زيادة ولا بيتقفل ظلم.

| الحالة | معناها | بيشوف إيه |
|---|---|---|
| `pending` | لسه ماتفعلش | صفحة الانتظار |
| `open` | شغال | كل حاجة |
| `overdue` | عدى الدفعة بأكتر من 3 أيام | صفحة الدفع بس |
| `blocked` | وقفه الفريق | رسالة تواصل |
| `ended` | الاشتراك خلص | درجاته وتقاريره، من غير فيديو وملفات (افتراض) |
| `cancelled` | ملغي | رسالة تواصل |

### جداول مابتتعدلش

`payments` و`qa_questions` و`qa_replies` و`teacher_statements` و`audit_log` عليها trigger بيرفض التعديل والمسح. العقود والفلوس مبنية عليها. الغلط في دفعة بيتصلح بصف سالب فيه `reverses_id`، والسؤال المسيء بيتخفي بصف في `qa_hidden`. وساعة الرد بتتحسب من `qa_response_times`، ومفيش خانة حد يقدر يكتب فيها رقم.

### ترتيب الدفع

`payment_ranks` بيرتب بوقت التحويل الفعلي (`paid_at`) مش وقت التسجيل. لو دفعة اتعكست، الطالب بيخرج من الترتيب واللي بعده بيطلع مكانه. عشان كده الكشف بيتحفظ `snapshot` وقت إصداره وأي فرق بيظهر في الكشف اللي بعده.

### السؤال مش بيتغير بعد ما يتحل

تعديل سؤال مستخدم بيقفل النسخة القديمة (`retired_at`) ويعمل نسخة جديدة بنفس الكود. الدرجات القديمة بتفضل على النص اللي الطالب شافه.

**لو سؤال طلع مفتاح إجابته غلط:** الفريق يصلحه ويختار «إعادة تصحيح». الاختيار الصح بيتغير على نفس النسخة، والمحاولات المنتهية بيتعاد حساب عدد الصح والغلط فيها، والعملية بتتسجل في `audit_log`.

### الدرجات أعداد صحيحة

1.5 و−0.4 متخزنين 15 و−4. الدرجة عمود محسوب في القاعدة، فمفيش كسور عشرية بتضيع ولا كود بيكتب درجة بإيده.

### أسئلة الشامل

`full_exam_questions.question_id` عليه UNIQUE، و`pool = 'full_exam'` بيبعد السؤال عن باقي الامتحانات. الاتنين مع بعض بيضمنوا «دايمًا جديدة على الطالب»، حتى للي بيعيد السنة.

### جداول مميزات المنصة

في [0005_platform.sql](../migrations/0005_platform.sql): `chat_messages` و`chat_likes` و`chat_mutes` للشات، و`notes`، و`saved_questions`، و`reviews`، و`certificates`، و`announcements`. الامتحان التراكمي = `chapters.checkpoint`، ونوعه في `exams.kind` اسمه `checkpoint`. أيام المذاكرة مش متخزنة: بتتحسب من نشاط الطالب نفسه.

وفي [0006_support.sql](../migrations/0006_support.sql): `tickets` و`ticket_messages` للدعم، و`tasks` لمهام الطالب، و`contact` صف واحد لبيانات التواصل، و`users.guide_hidden_at`. حالة المتابعة والدرجة المتوقعة مش متخزنين: بيتحسبوا كل مرة.

## قواعد الكود مسؤول عنها

القاعدة مش بتفرض دول، ولازم اختبار لكل واحدة:

1. `teacher_id` و`assigned_teacher_id` لمستخدم دوره مدرس، و`student_id` لطالب.
2. المدرس الأساسي مسجل في `subject_teachers` لنفس المادة والدفعة، و`subject_id` في الحصة هو مادة الدرس.
3. سؤال من بنك `practice` مايدخلش الشامل، والعكس.
4. التغيير الذاتي للمدرس مرة واحدة وجوه أول أسبوع. بيتعد من `primary_teachers` اللي `created_by` فيها هو الطالب نفسه.
5. `option_order` فيه اختيارات نفس السؤال بالظبط.
6. تمديد المحاولة بيضيف صف في `attempt_extensions` ويزود `deadline_at` في نفس الـ transaction.
7. الحركة العكسية بنفس مبلغ وقسط الدفعة الأصلية.

## الاحتفاظ بالبيانات

`playback_grants` و`auth_sessions` المنتهية بتتمسح بعد 90 يوم. بيانات الطالب بعد نهاية اشتراكه: محتاجة قرار من محمود، والمقترح سنة ونص عشان التجديد وحسابات المدرسين.

</div>
