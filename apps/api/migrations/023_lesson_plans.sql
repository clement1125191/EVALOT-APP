CREATE TABLE lesson_plans (
 id uuid PRIMARY KEY,
 teacher_id uuid NOT NULL REFERENCES teachers(id),
 assignment_id uuid NOT NULL REFERENCES teaching_assignments(id),
 title text NOT NULL,
 lesson_date text NOT NULL DEFAULT '',
 objectives text NOT NULL,
 activities text NOT NULL,
 assessment text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','APPROVED')),
 revision integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),
 approved_at timestamptz
);
CREATE INDEX lesson_plans_owner ON lesson_plans(teacher_id,created_at DESC);
