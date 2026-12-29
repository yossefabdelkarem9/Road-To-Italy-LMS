import type { Role } from '@/modules/auth'

/** فقرة، أو خطوات بالترتيب، أو نقط. اللينكات مكتوبة [كلام](/صفحة) */
export type Block = string | { steps: string[] } | { list: string[] } | { h: string }
export type Article = { slug: string; title: string; summary: string; group: string; roles: Role[]; guest?: true; paths?: string[]; body: Block[] }

const S: Role[] = ['student'], T: Role[] = ['teacher'], A: Role[] = ['staff'], ST: Role[] = ['student', 'teacher'], ALL: Role[] = ['student', 'teacher', 'staff']

/** paths = الصفحات اللي المقال بيظهر فيها أول واحد لما تدوس Help. الأطول بيكسب */
export const HELP: Article[] = [
  // ===== البداية =====
  { slug: 'how-the-course-works', title: 'How the course works', summary: 'Courses, chapters, lessons and exams, from the first class to the IMAT.', group: 'Getting started', roles: S, guest: true, paths: ['/learn', '/subjects'], body: [
    'One subscription covers every IMAT course: biology, chemistry, physics and maths, logic, and reading and general knowledge. Each course is split into chapters, and each chapter into lessons.',
    { h: 'Every lesson has the same steps' },
    { steps: ['Attend the live class, or watch its recording later.', 'Take the quick quiz. It opens when the class ends.', 'Study the lesson file, then press “I studied the file”.', 'Take the hard quiz.', 'Take the cumulative quiz, which mixes in earlier lessons.'] },
    { h: 'Bigger exams' },
    { list: ['A chapter exam opens when every lesson in the chapter has been taught.', 'After some chapters there is a cumulative exam on everything so far in the course.', 'The team schedules subject exams and full mocks, which follow the real IMAT.'] },
    'A step stays locked until the one before it is done. The lock says what opens it.'] },
  { slug: 'sign-up-and-activation', title: 'Signing up and activating your account', summary: 'What you need to sign up and what happens next.', group: 'Getting started', roles: S, guest: true, paths: ['/waiting', '/register'], body: [
    { steps: ['Open the sign-up page and enter your name, mobile number, email, and a parent’s name and number.', 'Choose a teacher for each course. If a course has one teacher, that teacher is chosen for you.', 'Send the first payment by bank transfer or InstaPay, then send the receipt to the team.', 'The team activates your account. The waiting page then opens by itself.'] },
    'You can attend the live classes of any teacher in the course. Your chosen teacher is the one who answers your questions and follows your results.',
    'Waiting longer than you expected? [Send a support request](/support) from the waiting page.'] },
  { slug: 'two-devices', title: 'Logging in and the two-device limit', summary: 'Why you see “already in use on two devices” and how to fix it.', group: 'Account and payments', roles: S, guest: true, paths: ['/login', '/account?tab=devices'], body: [
    'You log in with your email or your mobile number. An account works on two devices, and each browser counts as one device.',
    { list: ['Open links from WhatsApp or Facebook in Chrome or Safari. The browser inside those apps counts as a separate device.', 'Clearing cookies or using private browsing makes the same phone look new.', 'You can see your devices under [My account, Devices](/account?tab=devices).'] },
    'If you changed your phone, ask the team to remove the old device. Then you can log in on the new one immediately.'] },
  { slug: 'password', title: 'Changing or resetting your password', summary: 'From inside your account, or by email if you forgot it.', group: 'Account and payments', roles: ALL, guest: true, paths: ['/forgot', '/account?tab=security', '/teacher/profile', '/staff/profile'], body: [
    { h: 'You know your password' }, 'Open your account or profile page and use the Password form. Changing it logs out your other devices.',
    { h: 'You forgot it' }, { steps: ['Press “Forgot your password?” on the login page.', 'Enter the email on your account. The link you receive works for 24 hours.', 'Choose a new password of 8 characters or more.'] },
    'If your account has no email, ask the team for a new password link.'] },
  // ===== الحصص =====
  { slug: 'live-class', title: 'Attending a live class', summary: 'Joining, the chat, and asking your teacher.', group: 'Classes and lessons', roles: S, paths: ['/sessions', '/calendar'], body: [
    { steps: ['When a class goes live, a red bar appears on your home page. Press “Join the class”.', 'The video opens with a panel beside it: chat, questions, your notes, and the course content.', 'Close the panel for a wider video, and open it again at any time.'] },
    { list: ['Chat is for everyone in the class. Teachers can pin a message or pause the chat.', 'Questions go to your own teacher, who has a deadline to reply. Use them for anything you need a proper answer to.', 'Notes are private, and a note written during a live class saves its time in the video.'] },
    { h: 'How attendance is counted' }, 'You are marked present if you keep the class page open for at least half of the class. If you miss it, watching the recording is shown separately in your reports.'] },
  { slug: 'recordings', title: 'Watching a recording', summary: 'Where recordings are, and why your number appears on the video.', group: 'Classes and lessons', roles: S, body: [
    'After a class ends, the team uploads the recording. The lesson page shows “Recording ready” when you can watch it.',
    'Your name and number move across the video because the recording is for your account only. Sharing it can lead to your account being suspended.',
    { h: 'If the video does not play' }, { list: ['Refresh the page. Each video link works for a short time.', 'Use an updated Chrome or Safari, and turn off screen-recording apps.', 'Still black? [Tell the team](/support) which class it is and which device you use.'] }] },
  { slug: 'lesson-steps', title: 'Why is a quiz locked?', summary: 'What opens each step of a lesson.', group: 'Classes and lessons', roles: S, paths: ['/lessons'], body: [
    { list: ['Quick quiz: opens for everyone as soon as a class on the lesson ends.', 'Study file: opens after you submit the quick quiz.', 'Hard quiz: opens after you open the file and press “I studied the file”.', 'Cumulative quiz: opens after the hard quiz. The first lesson of a course does not have one.', 'Chapter exam: opens when every lesson in the chapter has been taught.'] },
    'If the file step says it is being uploaded, the team has not added the file yet. You will be able to continue once it is there.'] },
  { slug: 'ask-a-question', title: 'Asking your teacher a question', summary: 'How to ask, attach a photo, and find the answer.', group: 'Classes and lessons', roles: S, body: [
    { steps: ['Open the class the question is about.', 'Choose Questions in the panel, and write your question. You can add a photo of your work.', 'You get a notification when your teacher replies.'] },
    'Questions are about the lesson. For your account, payments or a technical problem, [contact the team](/support) instead.'] },
  { slug: 'notes-and-search', title: 'Notes and search', summary: 'Find anything you wrote or studied.', group: 'Classes and lessons', roles: S, paths: ['/notes'], body: [
    'Write a note from the Notes tab beside any class or lesson. [Your notes](/notes) are listed by lesson, and only you can see them.',
    'Press Ctrl+K, or Cmd+K on a Mac, to search courses, lessons, classes and your own notes from any page. On a phone, use the search icon at the top.'] },
  // ===== الامتحانات =====
  { slug: 'taking-an-exam', title: 'Taking an exam', summary: 'The timer, saving, and what happens if you lose your connection.', group: 'Exams and results', roles: S, paths: ['/exams', '/attempts'], body: [
    { list: ['The timer starts when you press “Start exam” and keeps running if you close the page.', 'Every answer is saved as you choose it. The page says “All answers saved”.', 'You can move between questions, change answers, and flag a question to return to.', 'When the time runs out, the exam is submitted by itself with the answers you saved.'] },
    { h: 'If you lose your connection' }, 'Go back to the exam on the same account and press “Resume exam”. Your answers are still there. If you lost a lot of time, [send a support request](/support) with the exam name, and the team can extend it.',
    { h: 'Second attempt' }, 'Every exam except the full mock allows a second attempt, with a mix of old and new questions. Your averages use the first attempt, because it shows your real level.'] },
  { slug: 'scoring', title: 'How exams are scored', summary: '1.5 for a correct answer, minus 0.4 for a wrong one.', group: 'Exams and results', roles: S, guest: true, body: [
    'Every exam uses IMAT scoring.', { list: ['Correct answer: +1.5', 'Wrong answer: −0.4', 'Blank: 0'] },
    'A full mock has 60 questions in 100 minutes, so the highest score is 90. Percentages are your score divided by the highest possible score, and never go below zero.',
    { h: 'Should you guess?' }, 'A random guess between five options gains 1.5 one time in five and loses 0.4 the other four, which is close to zero. If you can rule out even one option, guessing helps on average.',
    'The target in every chapter is 70%. Scoring less does not lock the next lesson.'] },
  { slug: 'practice', title: 'Practising your mistakes', summary: 'Short quizzes from questions you have already seen.', group: 'Exams and results', roles: S, paths: ['/practice'], body: [
    '[Practice](/practice) builds a 10-question quiz from questions whose answers you have seen, starting with the ones you got wrong or left blank. The answer and explanation appear immediately, and nothing here affects your scores.',
    'To keep a question for later, press “Save question” in an exam review. Saved questions have their own quiz.'] },
  { slug: 'progress-and-estimate', title: 'Reading your progress page', summary: 'Study days, your weekly average, and the estimated IMAT score.', group: 'Exams and results', roles: S, paths: ['/progress'], body: [
    { h: 'Study days' }, 'A day counts when you finish an exam, attend a class, watch a recording, study a file, ask a question or write a note. The week starts on Saturday, and you can change your weekly goal.',
    { h: 'Weekly average' }, 'The average of all your first attempts each week. One low quiz matters less than the direction over several weeks.',
    { h: 'Estimated IMAT score' }, 'For each section, we take the share of your first-attempt answers that were correct and wrong, and apply it to the number of questions that section has on the IMAT. A section appears once you have answered 20 questions in it, and the total appears once all five are ready.',
    'It describes your answers so far. Course quizzes are not the same as the real exam, so use full mocks as the closest guide.'] },
  { slug: 'study-plan', title: 'Using your study plan', summary: 'Everything due, in one list, with your own tasks.', group: 'Exams and results', roles: S, paths: ['/plan'], body: [
    'Your [study plan](/plan) collects the next step of each lesson, upcoming classes, exam times and payments. These disappear by themselves when they are done.',
    { list: ['A lesson step is due 48 hours after the class. After that it moves to Overdue, but it stays open.', 'Add your own tasks with a date, such as “Revise meiosis”.', 'Tick a task when it is done. Finished tasks stay visible for a week.'] },
    'To get classes and exams on your phone, open the [calendar](/calendar) and download the calendar file.'] },
  { slug: 'certificates', title: 'Getting a certificate', summary: 'One certificate for each course you finish.', group: 'Exams and results', roles: S, guest: true, body: [
    'When you finish every step of every lesson in a course, the course page shows “Get your certificate”. Your certificates are also listed on the [progress page](/progress).',
    'Each certificate has a code. Anyone with the code can check it on this site.'] },
  // ===== الحساب =====
  { slug: 'payments', title: 'Payments and paused accounts', summary: 'Due dates, sending a receipt, and what a pause means.', group: 'Account and payments', roles: S, paths: ['/account', '/account?tab=payments'], body: [
    'Your payments and their due dates are under [My account, Payments](/account?tab=payments). Pay by bank transfer or InstaPay, then send the receipt to the team.',
    { list: ['You get a reminder before the due date.', 'There are a few grace days after it. If the payment has still not been recorded, the account pauses.', 'A paused account keeps all your scores, notes and progress. It opens as soon as the payment is recorded.'] },
    'If you paid and it is not showing, [send a support request](/support) and attach a photo of the receipt.'] },
  { slug: 'switch-teacher', title: 'Switching your teacher', summary: 'When you can do it yourself, and when to ask.', group: 'Account and payments', roles: S, paths: ['/account?tab=teachers'], body: [
    'During the first days of your subscription you can switch the teacher of each course once, from [My account, Teachers](/account?tab=teachers). The page shows the last day.',
    'After that, ask the team. Your scores and progress stay as they are, and new questions go to the new teacher.'] },
  { slug: 'contact-the-team', title: 'Contacting the team', summary: 'How support requests work.', group: 'Account and payments', roles: ST, paths: ['/support'], body: [
    { steps: ['Open [Support](/support) and fill in “New request”.', 'Choose what it is about, and describe what happened. A screenshot helps.', 'You get a notification when the team replies, and you can answer in the same request.'] },
    'Close a request when it is solved. Writing in a closed request opens it again.'] },
  // ===== المدرس =====
  { slug: 'teacher-classes', title: 'Teaching a live class', summary: 'Before, during and after the class.', group: 'Teaching', roles: T, paths: ['/teacher', '/teacher/sessions', '/teacher/calendar'], body: [
    { h: 'Before' }, 'The team schedules your classes and adds the YouTube live link. You can see them in [Classes](/teacher/sessions) and the [calendar](/teacher/calendar).',
    { h: 'During' }, { list: ['The team presses “Start class” when the stream is running, and students join from their home page.', 'The class page shows the chat and the questions beside the video. You can pin or remove a message, stop a student from writing, or pause the chat.'] },
    { h: 'After' }, 'When the team ends the class, the quick quiz opens for every student. Attendance is ready on the dashboard straight away.'] },
  { slug: 'teacher-questions', title: 'Answering student questions', summary: 'Deadlines, attachments, and how reply time is measured.', group: 'Teaching', roles: T, paths: ['/teacher/questions', '/teacher/response-times'], body: [
    '[Questions](/teacher/questions) lists what is waiting for you, with the closest deadline first. The number beside it in the menu is how many are open.',
    { list: ['Reply with text, a photo, or both. Formulas between two $ signs are shown properly.', 'The clock runs from the question to your first reply, day and night. It is recorded by the server and cannot be changed.', 'A question past its deadline is shown to the team.'] },
    'Your averages are in [My reply times](/teacher/response-times).'] },
  { slug: 'teacher-tracking', title: 'Following your students', summary: 'What “Needs help” means and how to use it.', group: 'Teaching', roles: T, paths: ['/teacher/students'], body: [
    '[My students](/teacher/students) shows the students who chose you as their main teacher, using only your courses. Each student has a status, with the reason written beside it.',
    { list: ['Needs help: no activity for 7 days, at least 4 overdue quizzes that make up half of the quizzes or more, an average under 50%, or three smaller signs together.', 'Keep an eye on: at least one sign, such as an overdue quiz or an average under 70%.', 'On track: none of these.'] },
    'Open a student to see their weekly average, weak topics, scores and recent activity.'] },
  { slug: 'teacher-results', title: 'Finding what to explain again', summary: 'Lesson averages and the questions most students missed.', group: 'Teaching', roles: T, paths: ['/teacher/hard-questions', '/teacher/courses'], body: [
    '[Most got it wrong](/teacher/hard-questions) lists questions that more than half of your students missed on their first attempt, after at least 5 answers. It also shows which wrong option they chose, which usually points to the misunderstanding.',
    'The dashboard shows the average for each lesson you taught. [My courses](/teacher/courses) shows what is taught, what is next, and whether each lesson has questions, a file and a recording.'] },
  { slug: 'teacher-announcements', title: 'Posting an announcement', summary: 'Reach every student in your course.', group: 'Teaching', roles: T, paths: ['/teacher/announcements'], body: [
    'Write a title and a message in [Announcements](/teacher/announcements), and choose the course. Students get a notification as soon as you publish.',
    'Pin an announcement to keep it at the top. Removing one hides it for everyone.'] },
  // ===== الفريق =====
  { slug: 'staff-daily', title: 'A day on the platform', summary: 'What to check, in order.', group: 'Running the platform', roles: A, paths: ['/staff', '/staff/actions'], body: [
    { steps: ['Open [Needs action](/staff/actions). It lists everything waiting: activations, overdue questions, classes without a link, missing recordings and support requests.', 'Reply to [support requests](/staff/support), oldest first.', 'Check [Student tracking](/staff/tracking) for students who need a call.', 'Start and end each class on time from its page.'] },
    'Needs action empties itself. There is nothing to tick off.'] },
  { slug: 'staff-setup', title: 'Setting up a new intake', summary: 'From dates and price to the first class.', group: 'Running the platform', roles: A, paths: ['/staff/settings'], body: [
    { steps: ['Set the dates, price and rules in [Settings](/staff/settings).', 'Create teacher accounts in [Teachers and admins](/staff/team) and send each one their password link.', 'Assign teachers to subjects in [Curriculum](/staff/curriculum). A subject without a teacher does not appear at sign-up.', 'Add chapters and lessons, and upload study files.', '[Upload questions](/staff/questions/import), then schedule classes.', 'Add the WhatsApp number and email in [Settings, Contact](/staff/settings?tab=contact).'] },
    'Starting a new intake makes it the current one, and new sign-ups go to it. Students of the old intake keep their access until it ends.'] },
  { slug: 'staff-students', title: 'Activating students and recording payments', summary: 'Activation, payments, corrections and pauses.', group: 'Running the platform', roles: A, paths: ['/staff/students'], body: [
    { h: 'Activation' }, 'Open the student, enter the agreed price and what was paid, and press “Activate account”. The first payment must be at least half. The rest becomes the second payment.',
    { h: 'Later payments' }, 'Use “Record payment” under the student’s Payments tab. Enter the time on the receipt, because it sets the payment order.',
    { h: 'Mistakes' }, 'Payments are never edited. Press “Reverse” on the wrong one and record it again. Both stay in the history.',
    { h: 'Suspending' }, 'An overdue account pauses by itself after the grace days. “Suspend account” is for other reasons, and stays until you open it again.'] },
  { slug: 'staff-devices', title: 'When a student cannot log in', summary: 'Devices, password links and account status.', group: 'Running the platform', roles: A, body: [
    { steps: ['Check the status beside the student’s name. Paused and suspended accounts can log in but see the waiting page.', 'Open the Account tab. If there are two devices, remove the one they no longer use.', 'If they forgot the password, create a new password link and send it to them. It works once, for 24 hours.'] }] },
  { slug: 'staff-tracking', title: 'Reading student tracking', summary: 'How the status is worked out, and what to do with it.', group: 'Running the platform', roles: A, paths: ['/staff/tracking'], body: [
    { list: ['Needs help: no activity for 7 days, at least 4 overdue quizzes that make up half of the quizzes or more, an average under 50%, or three smaller signs together.', 'Keep an eye on: at least one sign, such as an overdue quiz, missed classes or an average under 70%.', 'On track: none of these.'] },
    { list: ['A quiz is overdue 48 hours after the class of the student’s own teacher.', 'Attendance counts live classes. Recordings watched instead are added when deciding who missed too many.', 'Averages use first attempts. The arrow compares the last 14 days with everything before.'] },
    'Download the list as Excel to divide the calls between the team.'] },
  { slug: 'staff-classes', title: 'Running a class and its recording', summary: 'From the YouTube link to the finished recording.', group: 'Running the platform', roles: A, paths: ['/staff/sessions', '/staff/calendar'], body: [
    { steps: ['Schedule the class in [Classes](/staff/sessions) with an unlisted YouTube live link.', 'Start the stream on YouTube, then press “Start class”.', 'When it finishes, press “End class”. The quick quiz opens for every student.', 'Upload the file to VdoCipher and paste the video ID on the class page.', 'When the recording is ready, delete the YouTube copy and confirm it.'] },
    'Do not forget “End class”. Until you press it, nobody can take the quiz.'] },
  { slug: 'staff-questions', title: 'Uploading questions from Excel', summary: 'The template, formulas, images and common errors.', group: 'Running the platform', roles: A, paths: ['/staff/questions', '/staff/curriculum'], body: [
    { steps: ['Download the template from [Upload Excel](/staff/questions/import).', 'Fill one row per question. The lesson code must match a lesson in the curriculum.', 'Add images as one ZIP file, with names that match the image column.', 'Press “Check file”. Nothing is saved yet: you see new, changed and wrong rows first.', 'Approve the file.'] },
    { list: ['Write formulas between two $ signs, and chemistry with \\ce{…}.', 'Uploading the same code again updates the question. Old attempts keep the version the student saw.', 'Each lesson needs 15 easy and 30 hard questions so the second attempt has new ones.'] }] },
  { slug: 'staff-exams', title: 'Scheduling subject exams and full mocks', summary: 'Dates, generating the paper, extending time and results.', group: 'Running the platform', roles: A, paths: ['/staff/exams'], body: [
    'Lesson quizzes, chapter exams, cumulative exams and the daily review are created automatically. You schedule subject exams and full mocks from [Exams, Schedule](/staff/exams?tab=schedule).',
    { h: 'Full mock' }, { steps: ['Add the date. The exam starts as a draft that students cannot see.', 'Open it and press “Generate paper”. It takes 60 reserved questions that were never used before.', 'Review the questions, then publish. The paper cannot change after that.'] },
    { h: 'During the exam' }, 'You can extend the time for everyone from the exam page, or for one student from their Exams tab.',
    { h: 'Results' }, 'The exam page shows the average, the spread of scores, and who has not taken it.'] },
  { slug: 'staff-support', title: 'Answering support requests', summary: 'Open, answered and closed.', group: 'Running the platform', roles: A, paths: ['/staff/support'], body: [
    { list: ['Open: waiting for the team. The oldest is first.', 'Answered: waiting for the person who wrote. Their reply moves it back to Open.', 'Closed: solved. A new message opens it again.'] },
    'Every admin gets a notification for a new request. The request page links to the student, so you can fix the problem and reply without searching.'] },
  { slug: 'staff-reports', title: 'Reports, parents and statements', summary: 'What each report shows and how to share it.', group: 'Running the platform', roles: A, paths: ['/staff/reports', '/staff/parents', '/staff/statements', '/staff/reviews'], body: [
    { list: ['[Reports](/staff/reports) has a tab for chapters under 70%, late quizzes, attendance, payments and teacher replies. Each one downloads as Excel.', '[Parents](/staff/parents): a weekly message for each student is prepared every Friday. Edit it if you like, send it on WhatsApp, and mark it as sent.', '[Teacher statements](/staff/statements) list the payments that count towards a teacher’s share. An issued statement is saved and cannot be edited.'] }] },
  { slug: 'staff-team', title: 'Teacher and admin accounts', summary: 'Creating accounts, and who can do what.', group: 'Running the platform', roles: A, paths: ['/staff/team', '/staff/activity', '/staff/announcements'], body: [
    { list: ['Any admin can create teacher accounts. Only the platform owner can create or close admin accounts.', 'A new account gets a link to choose a password. Send it privately.', 'A teacher sees only their own courses, students and questions, and never sees payments.', 'The [activity log](/staff/activity) records every change made by the team, with who and when.'] }] },
]

export const forRole = (role: Role | null) => HELP.filter((a) => (role ? a.roles.includes(role) : a.guest))
export const plain = (b: Block): string => (typeof b === 'string' ? b : 'h' in b ? b.h : ('steps' in b ? b.steps : b.list).join(' ')).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

/** كل الكلمات لازم تظهر. العنوان أهم من الملخص، والملخص أهم من النص */
export function findHelp(list: Article[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.map((a) => {
    const title = a.title.toLowerCase(), sum = a.summary.toLowerCase(), body = a.body.map(plain).join(' ').toLowerCase()
    return { a, n: words.every((w) => title.includes(w) || sum.includes(w) || body.includes(w)) ? words.reduce((n, w) => n + (title.includes(w) ? 9 : sum.includes(w) ? 3 : 1), 0) : 0 }
  }).filter((x) => x.n).toSorted((x, y) => y.n - x.n).map((x) => x.a)
}
/** المقال المناسب للصفحة: أطول مسار مطابق. التاب جزء من المسار */
export function helpFor(list: Article[], path: string, tab?: string | null) {
  let best: Article | undefined, size = 0
  for (const a of list) for (const p of a.paths ?? []) {
    const hit = p.includes('?') ? p === `${path}?tab=${tab}` : p === path || path.startsWith(p + '/')
    // /staff و /teacher أول كل المسارات، فمايكسبوش غير في صفحتهم هما
    if (hit && p.length > size && (p === path || !['/staff', '/teacher'].includes(p))) { best = a; size = p.length }
  }
  return best
}
