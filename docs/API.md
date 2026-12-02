# API Documentation

Base URL: `http://localhost:5000/api`  |  Format: JSON  |  Auth: `Authorization: Bearer <token>`

**Success:** `{ "success": true, ... }`  **Error:** `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`

| Status | Meaning |
|---|---|
| 200/201 | OK / created |
| 400 | Validation failed, invalid id |
| 401 | Missing, invalid or expired token; wrong credentials |
| 403 | Role not allowed, not the owner, deactivated account, exam not assigned |
| 404 | Not found |
| 409 | Conflict: duplicate, no attempts left, already submitted, edit locked by existing attempts, `code: "EXPIRED"` when saving after the deadline |

Roles: **A** admin, **T** teacher, **S** student, **Any** any signed-in user, **Public** no token.

## Auth
| Method | Path | Role | Description |
|---|---|---|---|
| POST | /auth/register | Public | Register a student `{name,email,password,rollNumber?}` (role is always `student`) |
| POST | /auth/login | Public | `{email,password}` returns `{token,user}`; audited |
| POST | /auth/logout | Any | Records logout (client discards token) |
| GET | /auth/me | Any | Current user |
| PUT | /auth/profile | Any | `{name?,rollNumber?}` |
| PUT | /auth/change-password | Any | `{currentPassword,newPassword}` |

## Users (admin)
| Method | Path | Description |
|---|---|---|
| GET | /users?role&isActive&search&page&limit | Paginated list |
| POST | /users | Create user with any role |
| PATCH | /users/:id/role | `{role}`; audited `ROLE_CHANGED`; cannot change own role |
| PATCH | /users/:id/status | `{isActive}`; cannot deactivate yourself |

## Classes
| Method | Path | Role | Description |
|---|---|---|---|
| GET | /classes | A,T | List with `studentCount` |
| GET | /classes/:id | A,T | With populated students |
| POST / PUT / DELETE | /classes, /classes/:id | A | Create / update / delete (409 if exams are assigned) |
| POST | /classes/:id/students | A | `{studentIds:[...]}` |
| DELETE | /classes/:id/students/:studentId | A | Remove a student |

## Question bank (T, A)
| Method | Path | Description |
|---|---|---|
| GET | /questions?search&subject&topic&difficulty&type&page&limit | Teachers see only their own; admins see all |
| GET | /questions/meta | Distinct subjects and topics |
| POST | /questions | `{type,text,options?,correctAnswer,explanation?,subject,topic,difficulty,marks}` |
| GET / PUT / DELETE | /questions/:id | Owner or admin; delete is 409 if used in an exam |

`correctAnswer`: MCQ = index of the correct option; True/False = `true`/`false`; Short = optional model answer.

## Examinations (T, A)
| Method | Path | Description |
|---|---|---|
| GET | /exams?search | Own exams (admin: all) with status and counts |
| POST | /exams | `{title,subject,description?,instructions?,duration,startDate,endDate,passingPercentage?,maxAttempts?,resultRelease(immediate|after_end|manual),showCorrectAnswers?,negativeMarking:{enabled,penaltyPercent},questions:[{question,marks}],classes:[ids]}`; `totalMarks` is computed |
| GET | /exams/:id | Full exam with questions (including answers) and classes |
| PUT | /exams/:id | Partial update. Questions, duration and negative marking are locked (409) once attempts exist |
| DELETE | /exams/:id | 409 if attempts exist |
| PATCH | /exams/:id/publish | `{publish:boolean}`; publishing needs >=1 question, >=1 class, future end date |
| PATCH | /exams/:id/release-results | `{publish:boolean}` for `manual` release mode |
| GET | /exams/:id/attempts | Attempts with student info |

## Student examination (S)
| Method | Path | Description |
|---|---|---|
| GET | /student/exams | Assigned, published exams with phase (`upcoming|live|ended`), attempts used, resume id |
| GET | /student/exams/:id | Instructions and metadata (no questions) |
| POST | /student/exams/:id/start | Starts (or resumes) the attempt; returns `attempt{deadline}`, `questions` (no answers), saved `answers`, `serverTime` |
| GET | /attempts/:id | Reload an attempt; `finished:true` if already submitted. **403 for another student's attempt** |
| PUT | /attempts/:id/answers/:questionId | `{response,markedForReview}`; 409 `EXPIRED` after the deadline |
| POST | /attempts/:id/submit | `{answers?:[{questionId,response,markedForReview}]}` final flush (accepted until deadline + grace); `submissionType` is `auto` if past the deadline |
| GET | /student/results | History; scores shown only when released |
| GET | /student/results/:id | Per-question breakdown; correct answers only when released |
| GET | /student/analytics | Summary, exam-wise and subject-wise performance |
| GET | /student/report.csv | Downloadable results |
| GET | /student/classes | Own classes |

## Evaluation (T, A)
| Method | Path | Description |
|---|---|---|
| GET | /evaluations/pending | Attempts waiting for manual grading |
| GET | /evaluations/attempts/:attemptId | All answers with correct answers and marks |
| PUT | /evaluations/answers/:answerId | `{marksAwarded,feedback?}`; 0 to max; audited `MANUAL_EVALUATION`; recalculates totals and moves the attempt to `evaluated` once nothing is pending |

## Analytics (T, A)
| Method | Path | Description |
|---|---|---|
| GET | /analytics/overview | Summary counts and exam-wise performance |
| GET | /analytics/exams/:id | Average/highest/lowest, pass rate, distribution, question-wise analysis |
| GET | /analytics/exams/:id/report.csv | Per-student report |

## Admin (A)
| Method | Path | Description |
|---|---|---|
| GET | /admin/stats | Totals and recent attempts |
| GET | /admin/audit-logs?action&from&to&page&limit | Audit trail |
| GET | /admin/attempts?status&exam&page&limit | All attempts |

## Health
`GET /health` returns `{ status: "ok" }`.
