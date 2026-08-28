# Build Instructions for Google Antigravity — SIH 26044 MVP (Final, 2-Day Version)
## Academia–Industry Skill Matching Portal — Student + Recruiter, Fully Integrated

You are building a **2-day hackathon MVP**. Speed and a working end-to-end demo matter far more than architecture, scale, or security. Cut every corner that doesn't threaten the demo. This document is the complete scope — both sides, one integrated system. Do not add anything beyond it.

---

## 1. Ground rules

- No microservices, no ORM, no separate service/controller/repository layers. One backend, a handful of files.
- Simplest possible storage: **in-memory JavaScript objects, persisted to a single JSON file on disk**, write-through on every change. No SQL, no MongoDB.
- Auth: **no passwords.** Login = enter your name + pick role (student/recruiter) → finds-or-creates that person's record. Say this out loud to judges as a deliberate scope cut, not an oversight.
- Prefer a few longer HTML pages over many tiny ones.
- Do not build: resume upload, notifications, email, password reset, admin panel, analytics, pagination, search/filter UI, multi-recruiter-per-company accounts, or anything not listed below.
- Get the whole flow working ugly first. Polish only if time remains.

---

## 2. Tech stack

- **Backend:** Node.js + Express. `server.js` + 2-3 small helper files.
- **Storage:** One JSON file (`data.json`), loaded into memory on start, saved after every mutating request, via a small `store.js` wrapper.
- **Frontend:** Plain HTML/CSS/JS, static files served by Express. No framework, no build step.
- **Auth:** Name + role, stored in `localStorage` client-side after "login." No hashing, no tokens.

---

## 3. The two sides, and how they connect

**STUDENT SIDE**
1. Login (name → student record).
2. Set skills: self-rated 0-100 score per skill (sliders/dropdowns) — no quiz engine.
3. Browse internships → see match % + strong/weak skills per internship (computed against the student's own skill scores).
4. Apply to an internship.
5. View own applications + their current status.

**RECRUITER SIDE**
1. Login (name → recruiter record, treated as the "company").
2. Create an internship: title + description (optional) + required skills, each with an importance weight (1-5).
3. View/manage own internships (list, edit required skills, delete).
4. Open an internship's applicant list → see every applicant **ranked by match % descending**, using the exact same match calculation the student side sees.
5. Click into an applicant's profile → see their full skill list/scores, not just the ranked summary.
6. Update an application's status (Applied → Shortlisted / Rejected / Accepted).

**THE INTEGRATION POINT**
Both sides read and write the same `internships`, `students`, and `applications` records in `data.json`. There is exactly **one** `computeMatch()` function (Section 6), called by:
- the student's internship list (match % per internship for that student), and
- the recruiter's applicant list (match % per applicant for that internship).

Nothing about matching is duplicated or reimplemented per-side — this is the core technical story to tell judges: one shared, transparent algorithm, two viewpoints on the same data.

---

## 4. Minimal file structure

```
/project-root
  server.js          // Express app + all routes
  store.js           // load/save data.json + getters/setters
  matching.js         // computeMatch(studentSkills, requiredSkills)
  data.json           // seed data, overwritten as app runs
  seed.js             // (optional) regenerates data.json
  package.json
  /public
    index.html          // landing + login (name + role picker)
    student.html         // student flow: skills, internship list w/ match %, my applications (sections/tabs on one page)
    recruiter.html         // recruiter flow: create internship, manage internships, applicant list, applicant profile view (sections/tabs on one page)
    style.css
    app.js               // all frontend JS: fetch calls + rendering
```

Under 10 files. Do not split further.

---

## 5. Data shape (`data.json`) — models the full relationship set

```json
{
  "skills": ["Python", "JavaScript", "React", "SQL", "C++", "Git", "HTML/CSS"],

  "students": [
    { "id": "s1", "name": "Asha", "skills": { "JavaScript": 80, "React": 60, "Git": 90 } }
  ],

  "recruiters": [
    { "id": "r1", "name": "TechCorp" }
  ],

  "internships": [
    {
      "id": "i1",
      "recruiterId": "r1",
      "title": "Frontend Intern",
      "description": "Build UI components for our product.",
      "requiredSkills": { "JavaScript": 5, "React": 5, "HTML/CSS": 3, "Git": 2 }
    }
  ],

  "applications": [
    { "id": "a1", "studentId": "s1", "internshipId": "i1", "status": "applied" }
  ]
}
```

Relationships:
- `internship.recruiterId` → `recruiters.id` (one recruiter, many internships)
- `application.studentId` → `students.id`, `application.internshipId` → `internships.id` (many-to-many between students and internships, via applications)
- Skill compatibility is never stored redundantly — it's always computed on the fly from `student.skills` + `internship.requiredSkills`, so it can never go stale if either side edits their data.

---

## 6. Matching algorithm — one function, both sides

In `matching.js`:

```js
function computeMatch(studentSkills, requiredSkills) {
  // requiredSkills: { skillName: weight (1-5) }
  // studentSkills:  { skillName: score (0-100) }
  let totalWeight = 0;
  let earned = 0;
  const weak = [];
  const strong = [];

  for (const [skill, weight] of Object.entries(requiredSkills)) {
    const score = studentSkills[skill] || 0;
    totalWeight += weight;
    earned += weight * (score / 100);
    if (score >= 70) strong.push(skill);
    else weak.push(skill);
  }

  const matchPercent = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  return { matchPercent, strong, weak };
}
```

Called from the backend in two places only (Section 7): the student's internship list, and the recruiter's applicant list. Never reimplemented on the frontend.

---

## 7. API — all in `server.js`, no separate route files

**Shared / login**
```
POST /api/login                          { name, role } -> { id, role, name }
GET  /api/skills                         -> list of skill names
```

**Student side**
```
POST /api/students/:id/skills            { skills: {name: score, ...} } -> saves skill map
GET  /api/students/:id                   -> student record incl. skills
GET  /api/internships/for-student/:id    -> all internships + matchPercent/strong/weak for this student, sorted by match desc
POST /api/applications                   { studentId, internshipId } -> creates application (status: "applied")
GET  /api/applications/mine/:studentId    -> student's applications, each with internship title + current status
```

**Recruiter side**
```
POST /api/internships                    { recruiterId, title, description, requiredSkills } -> creates internship
GET  /api/internships/mine/:recruiterId   -> recruiter's own internships
PUT  /api/internships/:id                 { title, description, requiredSkills } -> edits an internship
DELETE /api/internships/:id                -> deletes an internship
GET  /api/applications/for/:internshipId   -> all applicants for that internship, each with { studentId, name, matchPercent, strong, weak, status }, sorted by matchPercent desc
GET  /api/students/:id/profile             -> full applicant profile (name + full skills list) for the recruiter's applicant-detail view
PUT  /api/applications/:id/status          { status } -> updates application status
```

This is the complete API. Every endpoint above maps to exactly one line item in Section 3 — nothing extra.

---

## 8. Seed data

Include in `data.json` / `seed.js`:
- 5 students with **deliberately varied** skill scores (mix of strong/weak profiles).
- 2 recruiters/companies.
- 3-4 internships with different required skills and weights.
- 6-8 applications, spread so **at least one internship has 3+ applicants** — this is what makes the ranking demo land. A flat/boring dataset makes the ranking feature look broken even when it isn't.

---

## 9. Build order (2-day plan)

**Day 1**
1. Scaffold the file structure. Get Express serving `/public` and one dummy JSON route working — confirm the pipe end-to-end before building real features.
2. Build `store.js` and hand-write realistic seed data into `data.json`.
3. Build login, student skill entry, and `computeMatch` in `matching.js`. Verify one match % by hand against the seed data.
4. Build the student internship list (with match %) and student "apply" action.

**Day 2**
5. Build recruiter internship create/edit/delete and "my internships" list.
6. Build the recruiter applicant list (ranked) and applicant profile view — both using `computeMatch`.
7. Build application status update, and reflect it back on the student's "my applications" view.
8. Walk the full integrated flow start to finish (Section 10) and fix bugs.
9. Light UI cleanup only — labels, spacing, nothing chased for its own sake.
10. Write a short README: how to run (`npm install && node server.js`) and a demo script naming which seeded student/recruiter/internship to click through for judges.

---

## 10. Full end-to-end demo flow to test before calling it done

```
Recruiter logs in → creates an internship with weighted required skills
Student logs in → sets/edits their skill scores
Student sees that internship in their list with a computed match % and weak-skill flags
Student applies
Recruiter opens that internship's applicant list → sees the student ranked among other applicants by match %
Recruiter opens the student's applicant profile → sees their full skill breakdown
Recruiter updates the application's status
Student's "my applications" view reflects the new status
```

Every step above must actually work with real data flowing through the API — not mocked or hardcoded on either side.

---

## 11. What to tell judges

- One shared, transparent weighted-average matching function drives both the student's recommendations and the recruiter's applicant ranking — same formula, two views of the same underlying data. Not ML, and that's a deliberate, explainable design choice.
- Storage is a single JSON file for hackathon speed; swapping `store.js` for a real database later wouldn't require changing any route, matching, or ranking logic — the function signatures stay the same.
- Auth is simplified (name + role, no password) as a scope cut for the demo window — the data model already has students, recruiters, internships, and applications properly related, so real auth would slot in without restructuring anything else.

Do not claim any feature works unless it has actually been tested end-to-end with the seeded data.
