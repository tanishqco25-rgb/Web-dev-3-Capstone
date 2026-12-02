# Testing Report

## Honest status

| Check | Status |
|---|---|
| Server source files: JavaScript syntax (`node --check`) | Done - no errors |
| Client source files: JSX syntax (esbuild parse) | Done - no errors |
| Static check: every local import resolves to an existing file/export (server and client) | Done - no problems |
| Automated API tests (`server/tests/api.test.js`) | **Written, not executed by the author's tooling** (no MongoDB or npm network access was available while generating the code). Run `npm test` and record the result below |
| Manual end-to-end checklist below | **To be run by you** after `npm run seed` |

Do not submit this report with the "Result" column blank. Run each step, mark Pass/Fail, fix anything that fails, and attach screenshots.

## Automated tests (`cd server && npm test`)

Covers: registration (duplicate, weak password, role cannot be self-selected); login failures; role-based 401/403; admin creating a teacher, class and enrolments; question CRUD and validation; exam creation and publishing; draft exams hidden from students; students outside the class blocked; correct answers never present in the start payload; resume of a running attempt; invalid-answer rejection; another student's attempt returning 403; submit, post-submit edit rejection (409) and single-attempt enforcement (409); result hidden until evaluation completes; manual grading limits and permissions; exact score with negative marking (2 - 0.5 + 3 = 4.5/7 = 64.29%); analytics and CSV report; timer expiry with sweeper auto-submit (`submissionType: auto`, audit entry); role-change audit; deactivated user lockout.

## Manual verification checklist

Prepare: `npm run seed`, start server and client.

| # | Requirement | Steps | Expected | Result |
|---|---|---|---|---|
| 1 | Student registration | /register with new details | Account created, lands on student dashboard with "no exams" empty state | |
| 2 | Admin/teacher login | Log in with seeded accounts | Redirected to /admin and /teacher dashboards | |
| 3 | Backend role checks | As student, in Postman `GET /api/users` with the student's token | 403 | |
| 4 | Question CRUD | Teacher: add MCQ, True/False, Short; edit; delete unused one; try deleting a question used in an exam | Works; used question gives a clear 409 message | |
| 5 | Exam creation | Teacher: Exams > New, choose questions, set marks and classes | Appears in schedule list as Draft | |
| 6 | Scheduling/publish | Publish; set a future start | Students see it as Upcoming and cannot start | |
| 7 | Start exam | student1 > Operating Systems Quiz > Start | Attempt page with timer and palette | |
| 8 | Timer | Compare timer to the exam duration; refresh the page | Timer continues from the server deadline, not reset | |
| 9 | Answers saved | Answer, refresh | Answers and review flags restored; documents visible in MongoDB `answers` | |
| 10 | Auto-submit | Create an exam with duration 1 min, start it, wait | Page submits itself at 0; submission page says automatic; attempt `submissionType: auto` | |
| 11 | Objective evaluation | Submit an MCQ/TF-only exam | Score matches hand calculation, including negative marking | |
| 12 | Manual evaluation | Teacher > Evaluation > Grade | Marks saved; attempt becomes Evaluated once all graded | |
| 13 | Result calculation | Compare obtained/total/percentage with answers | Match | |
| 14 | Analytics | Teacher > Analytics > a finished exam | Real averages, highest, lowest, distribution, question accuracy | |
| 15 | Unauthorized access | Log out and open /teacher; as student open /admin; as student2 call `GET /api/attempts/<student1 attempt id>` | Redirect to login / own dashboard / 403 | |
| 16 | Buttons and forms | Click through every page, submit forms with bad data | Validation messages shown, no crashes | |
| 17 | Refresh persistence | Refresh on any page while logged in | Stay logged in on the same page | |
| 18 | Result release rules | Student views results of an `after_end` exam before it ends; of a `manual` exam before release | Score hidden with an explanatory note | |
| 19 | Audit logs | Admin > Audit Logs after the above | Entries for login, create, publish, start, submit, auto-submit, evaluation, role change | |
| 20 | Duplicate attempts | Start a single-attempt exam again after submitting | "Used all attempts" message | |

## Screenshots checklist (for the report)

Landing; login; registration; admin dashboard; user management; class management with students; audit logs; teacher dashboard; question bank with filters; add-question form; exam builder; exam schedule list; student dashboard; instructions page; live exam (timer + palette); submit confirmation dialog; submission page; evaluation grading page; student results list and detail; student performance charts; teacher exam analytics; CSV opened in a spreadsheet; 404 page; MongoDB Compass showing the collections.

## Postman

Import `docs/postman_collection.json`. Run one of the *Auth > Login* requests first: its test script stores the JWT in the collection variable `token`, which the collection uses as a Bearer token. Replace `:id` and `<...>` placeholders with real ids. All endpoints are listed in `docs/API.md`.
