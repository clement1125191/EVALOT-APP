CREATE TABLE school_report_requests (
 id uuid PRIMARY KEY,
 organization_id uuid NOT NULL REFERENCES organization_requests(id),
 educator_id uuid NOT NULL REFERENCES teachers(id),
 room_id uuid REFERENCES class_marks_rooms(id),
 status text NOT NULL DEFAULT 'INVITED' CHECK(status IN ('INVITED','SHARED','WITHDRAWN')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((status='INVITED' AND room_id IS NULL) OR status='WITHDRAWN' OR (status='SHARED' AND room_id IS NOT NULL))
);
CREATE INDEX school_report_requests_educator ON school_report_requests(educator_id,status);
CREATE UNIQUE INDEX school_report_shared_room ON school_report_requests(organization_id,room_id) WHERE status='SHARED';
CREATE TABLE school_report_consents (
 request_id uuid NOT NULL REFERENCES school_report_requests(id),
 share_id uuid NOT NULL REFERENCES class_marks_shares(id),
 teacher_id uuid NOT NULL REFERENCES teachers(id),
 active boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(request_id,share_id)
);
