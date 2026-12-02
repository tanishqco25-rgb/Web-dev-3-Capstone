# Architecture and Diagrams

(Diagrams use Mermaid, which GitHub renders automatically. Export to images for your report with https://mermaid.live.)

## System architecture

```mermaid
flowchart LR
  subgraph Browser
    R[React SPA<br/>Router, Auth context, Axios]
  end
  subgraph Server[Express API]
    MW[Middleware<br/>helmet, CORS, rate limit,<br/>JWT auth, role check, zod validation]
    C[Controllers]
    S[Services<br/>attempt, evaluation,<br/>analytics, audit]
    SW[Auto-submit sweeper]
  end
  DB[(MongoDB<br/>Mongoose models)]
  R -- HTTPS JSON + Bearer JWT --> MW --> C --> S --> DB
  SW --> S
```

## Data flow diagram (level 1)

```mermaid
flowchart TD
  A[Admin] -->|users, roles, classes| P1(1 Manage users and classes)
  T[Teacher] -->|questions| P2(2 Manage question bank)
  T -->|exam setup, publish| P3(3 Manage examinations)
  S[Student] -->|start, answers, submit| P4(4 Conduct examination)
  P4 --> P5(5 Evaluate)
  T -->|manual marks| P5
  P5 --> P6(6 Results and analytics)
  P6 -->|results, reports| S
  P6 -->|analytics, CSV| T
  P1 <--> D1[(Users, Classes)]
  P2 <--> D2[(Questions)]
  P3 <--> D3[(Exams, ExamQuestions, Assignments)]
  P4 <--> D4[(Attempts, Answers)]
  P5 <--> D4
  P6 --> D4
  P1 & P3 & P4 & P5 --> D5[(Audit logs)]
  A -->|monitor, audit| P6
```

## Use case diagram

```mermaid
flowchart LR
  Admin((Admin)):::a --- U1[Manage users and roles]
  Admin --- U2[Manage classes]
  Admin --- U3[Monitor exams and attempts]
  Admin --- U4[View audit logs]
  Teacher((Teacher)):::t --- T1[Manage question bank]
  Teacher --- T2[Create, schedule and publish exams]
  Teacher --- T3[Grade short answers]
  Teacher --- T4[View analytics and reports]
  Student((Student)):::s --- S1[Register and log in]
  Student --- S2[View assigned exams]
  Student --- S3[Take exam with timer]
  Student --- S4[View results and performance]
  classDef a fill:#fee2e2; classDef t fill:#e0e7ff; classDef s fill:#d1fae5;
```

## ER diagram

```mermaid
erDiagram
  USER ||--o{ QUESTION : creates
  USER ||--o{ EXAM : creates
  USER ||--o{ EXAMATTEMPT : takes
  USER ||--o{ AUDITLOG : performs
  CLASS }o--o{ USER : "has students"
  EXAM ||--o{ EXAMQUESTION : contains
  QUESTION ||--o{ EXAMQUESTION : "used in"
  EXAM ||--o{ EXAMASSIGNMENT : "assigned via"
  CLASS ||--o{ EXAMASSIGNMENT : receives
  EXAM ||--o{ EXAMATTEMPT : has
  EXAMATTEMPT ||--o{ ANSWER : records
  QUESTION ||--o{ ANSWER : "answered in"
  USER { string name string email string password string role bool isActive }
  CLASS { string name string description }
  QUESTION { string type string text array options string correctAnswer string subject string topic string difficulty number marks }
  EXAM { string title number duration date startDate date endDate number totalMarks bool isPublished string resultRelease }
  EXAMQUESTION { number marks number order }
  EXAMASSIGNMENT { id exam id class }
  EXAMATTEMPT { number attemptNumber date startedAt date deadline string status number obtainedMarks number percentage }
  ANSWER { string response bool markedForReview number marksAwarded bool needsManualGrading }
  AUDITLOG { string action string entityType date createdAt }
```

## Examination attempt sequence

```mermaid
sequenceDiagram
  participant S as Student (React)
  participant API as Express API
  participant DB as MongoDB
  S->>API: POST /student/exams/:id/start
  API->>DB: check assignment, window, attempts left
  API->>DB: create attempt (startedAt, deadline = min(start+duration, endDate))
  API-->>S: questions (no answers), deadline, serverTime
  loop while answering
    S->>API: PUT /attempts/:id/answers/:qid
    API->>DB: reject if now > deadline, else upsert answer
  end
  alt student submits or timer reaches 0
    S->>API: POST /attempts/:id/submit (final answers)
    API->>DB: apply answers if within grace, close attempt once
    API->>DB: score MCQ/TF, flag short answers
    API-->>S: submitted
  else browser closed
    API->>DB: sweeper auto-submits after deadline + grace
  end
```

## Schema summary

| Collection | Key fields | Indexes / constraints |
|---|---|---|
| User | name, email, password (bcrypt, `select:false`), role, isActive, rollNumber | unique email, role |
| Class | name, description, students[] | unique name, students |
| Question | type, text, options[], correctAnswer, subject, topic, difficulty, marks, createdBy | (createdBy, subject, topic, difficulty), text index; type-specific validation |
| Exam | title, instructions, subject, duration, startDate, endDate, totalMarks, passingPercentage, negativeMarking, maxAttempts, resultRelease, resultsReleased, showCorrectAnswers, isPublished, createdBy | (startDate, endDate), isPublished |
| ExamQuestion | exam, question, marks, order | unique (exam, question) |
| ExamAssignment | exam, class, assignedBy | unique (exam, class) |
| ExamAttempt | exam, student, attemptNumber, status, startedAt, deadline, submittedAt, submissionType, totals, evaluationStatus | **unique (exam, student, attemptNumber)** prevents duplicate attempts; deadline index for the sweeper |
| Answer | attempt, exam, student, question, response, markedForReview, type/subject/topic/maxMarks snapshot, answered, isCorrect, marksAwarded, needsManualGrading, feedback, gradedBy | unique (attempt, question) |
| AuditLog | user, actorName, actorRole, action, entityType, entityId, details, ip | action, createdAt |

## Key design decisions

1. **Server owns time.** The deadline is stored on the attempt. The client countdown uses the server clock offset received at load and is display-only.
2. **Autosave + final flush.** Each answer is persisted as it changes. Submit also sends the full answer set, accepted until deadline + a small grace period to cover network delay; saves after the deadline are rejected.
3. **Closed exactly once.** `findOneAndUpdate({status:'in_progress'})` makes submission atomic, so a manual submit, the sweeper and a lazy finalize cannot double-score an attempt.
4. **Answers never leak.** Student endpoints project out `correctAnswer`/`explanation`; they are included in a result only when `canViewResult` is true (evaluated AND release mode satisfied) and the exam allows it.
5. **Snapshot on Answer.** Subject, topic and max marks are copied to each Answer at submission so analytics stay stable if a question bank entry is later edited.
