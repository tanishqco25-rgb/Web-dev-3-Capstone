# Online Examination & Assessment Platform - Project Report

> Align headings, terminology and evaluation criteria with your Capstone Project Handbook before submission. The handbook was not available when this was drafted, so wording follows common capstone conventions.

## 1. Abstract
This project presents a secure, web-based Online Examination and Assessment Platform built with React, Node.js, Express and MongoDB. It supports three roles - administrators, teachers and students - and covers the full examination lifecycle: question-bank management, exam scheduling and class assignment, timed attempts with server-enforced deadlines and automatic submission, automatic evaluation of objective questions, manual grading of descriptive answers, controlled release of results, analytics and audit logging. Authentication uses JWT with bcrypt-hashed passwords, and authorization is enforced on the server through role checks and ownership rules. The system reduces manual effort and evaluation delay while protecting exam integrity.

## 2. Introduction
Traditional paper-based examinations require printing, invigilation, manual marking and tabulation, which is slow and error-prone. Web-based assessment can remove most of this overhead, but it must guarantee fair timing, protect answers, and keep trustworthy records. This project delivers a complete full-stack solution suitable for a college environment.

## 3. Problem statement
Institutions need a reliable way to conduct and evaluate examinations online such that (a) only authorised users access exams, (b) time limits cannot be bypassed by refreshing or manipulating the browser, (c) answers are stored persistently and objective questions are graded instantly, (d) teachers can grade descriptive answers efficiently, and (e) administrators can monitor activity and audit important actions.

## 4. Objectives
1. Provide role-based access for admin, teacher and student.
2. Build a reusable question bank (MCQ, True/False, Short answer) with subject, topic and difficulty.
3. Allow scheduled, class-assigned examinations with optional negative marking.
4. Deliver a student exam interface with a server-controlled timer, autosave, review marking and auto-submission.
5. Evaluate objective questions automatically and support manual evaluation.
6. Release results according to configurable rules and provide analytics and downloadable reports.
7. Record an audit trail of significant actions.

## 5. Proposed methodology
- **Process:** iterative, milestone-based development - architecture, models, authentication, question/exam management, exam interface, evaluation, results/analytics/admin, UI integration, testing, documentation.
- **Architecture:** three-tier. React single-page client; Express REST API organised into routes, controllers, services, validators and middleware; MongoDB with Mongoose schemas.
- **Security:** JWT, bcrypt, server-side authorization and ownership checks, zod validation, helmet, CORS allow-list, rate limiting, answer projection.
- **Reliability of timing:** deadline computed and stored by the server; atomic attempt closing; background sweeper plus lazy finalization.
- **Tools:** VS Code, Git/GitHub, Postman, MongoDB Atlas, Render/Vercel.

## 6. System design
See `docs/ARCHITECTURE.md` for the system architecture, data flow diagram, use-case diagram, ER diagram and the attempt sequence diagram.

## 7. Database schema explanation
Nine collections: **User**, **Class** (students array), **Question**, **Exam**, **ExamQuestion** (junction with per-exam marks and order), **ExamAssignment** (exam-to-class junction), **ExamAttempt**, **Answer** and **AuditLog**. Relationships use ObjectId references. Notable constraints: unique email; unique (exam, question) and (exam, class); unique (exam, student, attemptNumber) to prevent duplicate attempts under concurrency; unique (attempt, question) so each question has one answer per attempt. Question documents carry type-specific validation (MCQ option index range, True/False value). Full table in `docs/ARCHITECTURE.md`.

## 8. API documentation
See `docs/API.md`.

## 9. Testing
See `docs/TESTING.md` for the automated test suite, the 20-step manual checklist and the screenshot list. Record actual results there.

## 10. Conclusion
The platform meets the stated objectives: it conducts fair, time-bound examinations with persistent answers, evaluates objective questions instantly, supports teacher grading, controls result visibility, and provides analytics and auditing. The modular architecture makes it straightforward to extend.

## 11. Limitations
- No proctoring (webcam, tab-switch or copy-paste detection).
- JWT stored in `localStorage` (exposed to XSS; httpOnly cookies would harden this).
- A question edited after an exam was taken changes the text shown in old results (analytics use snapshots, text does not).
- No email notifications, password-reset flow or question import.
- Single-correct-answer MCQs only; no negative marking per question.
- Multi-step writes (e.g., replacing an exam's questions) are not wrapped in a transaction.

## 12. Future scope
Proctoring signals and tab-switch logging; random question order and per-student question pools; multiple-correct MCQs, numeric and file-upload answers; bulk question import (CSV/Excel); email/SMS notifications and password reset; httpOnly-cookie sessions with refresh tokens; WebSocket-based live monitoring; AI-assisted grading suggestions for short answers; accessibility extras (extra time accommodations, screen-reader audit); PDF report cards.

## 13. Viva questions and answers

**1. Why MongoDB for this project?** Exam data is document-shaped (a question with variable options, an attempt with answers) and the schema evolves easily. Mongoose adds validation and relationships; references plus unique indexes give the integrity we need.

**2. How do you stop a student from cheating the timer?** The server stores `deadline` when the attempt starts. Every save is checked against it and rejected after expiry. The client clock is display-only, using the offset from the server's `serverTime`.

**3. What happens if the student closes the browser?** The attempt stays `in_progress` with its deadline. When the deadline plus a short grace passes, the sweeper (every 30 s) auto-submits it using the answers already saved; any later request touching it also finalizes it.

**4. How are duplicate attempts prevented?** A unique index on (exam, student, attemptNumber). Two simultaneous start requests compute the same number; the second insert fails with a duplicate-key error which we convert to "resume" or "no attempts left".

**5. How are correct answers hidden?** Student endpoints project out `correctAnswer` and `explanation`. They appear only in result details once the attempt is evaluated and the release rule is satisfied (and the exam allows showing answers).

**6. How does authentication work?** Login verifies the bcrypt hash and issues a signed JWT. Middleware verifies it on each request and reloads the user, so deactivation and role changes take effect immediately.

**7. Why hash and not encrypt passwords?** Hashing is one-way; even administrators or a database leak cannot reveal passwords. bcrypt is deliberately slow and salted.

**8. Authentication vs authorization?** Authentication identifies the user (JWT). Authorization decides what they may do (role middleware plus ownership checks such as "teacher owns this exam").

**9. How is negative marking calculated?** For each wrong objective answer the penalty is `penaltyPercent` of that question's marks; unanswered questions are not penalised; the attempt total is clamped at zero.

**10. How is manual evaluation integrated?** Answered short-answer questions are flagged `needsManualGrading`. The attempt stays `submitted` until all are graded; each grading recalculates totals and flips the attempt to `evaluated` when none remain.

**11. What are the result-release modes?** Immediate (once evaluated), after the exam window ends, or manual release by the teacher.

**12. Why separate Exam and ExamQuestion?** The same question is reusable across exams with different marks and order; ExamQuestion is the many-to-many junction.

**13. How does the app survive a page refresh?** Auth token is in localStorage and `/auth/me` restores the user; the attempt page reloads questions, saved answers and the deadline from the server.

**14. How do you prevent one student reading another's attempt?** Every attempt route loads the attempt and compares `attempt.student` to the authenticated user, returning 403 otherwise.

**15. How is input validated?** zod schemas on the server for every body and query (types, ranges, cross-field rules); Mongoose validators as a second layer; the client validates for fast feedback but is never trusted.

**16. What is a REST API? Which HTTP methods and codes do you use?** Resource-oriented endpoints; GET/POST/PUT/PATCH/DELETE; 200/201 success, 400 validation, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict.

**17. What is middleware?** Functions run in order before controllers: security headers, CORS, JSON parsing, auth, role check, validation, then the centralized error handler.

**18. How is the audit log used?** Services call `logAudit` for logins, exam creation/publication, start, submit/auto-submit, manual evaluation, role changes; admins browse and filter it. Failures in logging never break the main action.

**19. Explain the unique indexes you used and why.** email; (exam, question); (exam, class); (exam, student, attemptNumber); (attempt, question). Each enforces a business rule at the database level, which is race-safe.

**20. How would you scale this?** Stateless API behind a load balancer; move the sweeper to a single worker or queue; index tuning and pagination (already used); cache analytics; read replicas.

**21. What are the security risks and mitigations?** XSS (React escaping, helmet); token theft (short expiry; consider httpOnly cookies); brute force (rate limiting); injection (validation, no raw operators); CSV formula injection (escaped); privilege escalation (server-side role checks, role cannot be chosen at registration).

**22. What is the difference between an SPA and a multi-page app?** The SPA loads once and React Router swaps views client-side; hence hosting needs a fallback rewrite to `index.html`.

**23. Why `bcryptjs`?** Same bcrypt algorithm implemented in pure JavaScript, avoiding native build problems across student machines. The `bcrypt` native package can be swapped in with no code changes beyond the import.

**24. What would you add next?** Proctoring signals, random question pools, bulk import, password reset, httpOnly cookies.

**25. What did you test and how?** Integration tests with supertest and an in-memory MongoDB covering authentication, authorization, the full attempt flow, scoring maths, auto-submit and audit; plus a manual checklist and Postman collection.
