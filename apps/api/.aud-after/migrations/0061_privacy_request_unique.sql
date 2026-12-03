-- 0061 Data-subject requests are registered once (WP-C15, FR-113, NFR-061).
-- A double submit or two staff registering the same letter would otherwise create two request rows
-- with two due dates for one request. BKL's reference to the original request identifies it per
-- student and type; a duplicate registration is refused (409, code privacy_request_duplicate).
CREATE UNIQUE INDEX privacy_request_duplicate
  ON privacy_request (student_id, type, lower(request_reference));
