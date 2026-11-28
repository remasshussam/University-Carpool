
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.rides(id),
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id),
  reviewed_user_id uuid NOT NULL REFERENCES public.profiles(id),
  stars integer NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT different_review_users
    CHECK (reviewer_id <> reviewed_user_id),

  CONSTRAINT one_review_per_pair_per_ride
    UNIQUE (ride_id, reviewer_id, reviewed_user_id)
);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view public reviews"
ON public.reviews
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can view their reviews"
ON public.reviews
FOR SELECT
TO authenticated
USING (
  reviewer_id = (SELECT auth.uid())
  OR reviewed_user_id = (SELECT auth.uid())
);

CREATE POLICY "Participants can submit completed ride reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (
  reviewer_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.rides r
    WHERE r.id = reviews.ride_id
      AND r.status = 'completed'
      AND (
        (
          r.driver_id = reviews.reviewer_id
          AND EXISTS (
            SELECT 1
            FROM public.ride_requests rr
            WHERE rr.ride_id = r.id
              AND rr.rider_id = reviews.reviewed_user_id
              AND rr.status = 'accepted'
          )
        )
        OR
        (
          r.driver_id = reviews.reviewed_user_id
          AND EXISTS (
            SELECT 1
            FROM public.ride_requests rr
            WHERE rr.ride_id = r.id
              AND rr.rider_id = reviews.reviewer_id
              AND rr.status = 'accepted'
          )
        )
      )
  )
);
