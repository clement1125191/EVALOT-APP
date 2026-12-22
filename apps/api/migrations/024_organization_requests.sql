CREATE TABLE organization_requests (
 id uuid PRIMARY KEY,
 requester_id uuid NOT NULL REFERENCES teachers(id),
 profile jsonb NOT NULL,
 proof_bytes bytea NOT NULL,
 proof_mime text NOT NULL,
 logo_bytes bytea,
 logo_mime text,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED')),
 revision integer NOT NULL DEFAULT 0,
 decision_reason text NOT NULL DEFAULT '',
 decided_by uuid REFERENCES teachers(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz
);
CREATE INDEX organization_requests_owner ON organization_requests(requester_id,created_at DESC);
