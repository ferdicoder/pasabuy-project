-- View: public.v_match_pairs
-- Captured manually from the live DB (pull-schema.sh never dumps views).

CREATE VIEW public.v_match_pairs AS
 SELECT r.request_id,
    t.trip_id,
    r.buyer_id,
    t.user_id AS traveler_id,
    jsonb_build_object('fit', p.fit, 'timing', p.timing, 'age', p.age, 'locality', p.locality, 'from_km', pf.distance_km, 'to_km', pt.distance_km) AS score_parts,
    (round(((((w.w_fit * p.fit) + (w.w_timing * p.timing)) + (w.w_age * p.age)) + (w.w_locality * p.locality)), 5))::numeric(6,5) AS score,
    w.version AS score_version
   FROM (((((public.requests r
     CROSS JOIN LATERAL ( SELECT match_score_config.version,
            match_score_config.w_fit,
            match_score_config.w_timing,
            match_score_config.w_age,
            match_score_config.timing_halflife_days,
            match_score_config.created_at,
            match_score_config.w_locality,
            match_score_config.max_match_km
           FROM public.match_score_config
          ORDER BY match_score_config.version DESC
         LIMIT 1) w)
     JOIN public.place_proximity pf ON (((pf.place_code = r.from_place_code) AND (pf.distance_km <= w.max_match_km))))
     JOIN public.trips t ON ((t.from_place_code = pf.near_code)))
     JOIN public.place_proximity pt ON (((pt.place_code = r.to_place_code) AND (pt.near_code = t.to_place_code) AND (pt.distance_km <= w.max_match_km))))
     CROSS JOIN LATERAL ( SELECT round((r.weight_kg / ((t.capacity_kg)::numeric - t.reserved_kg)), 5) AS fit,
            round(power(0.5, (((t.arrival_date - public.match_today()))::numeric / w.timing_halflife_days)), 5) AS timing,
            round((LEAST((1)::double precision, ((ln(((1)::numeric + (EXTRACT(epoch FROM (now() - COALESCE(r.created_at, now()))) / 86400.0))) / ln(31.0)))::double precision))::numeric, 5) AS age,
            round(GREATEST((0)::numeric, ((1)::numeric - (((pf.distance_km + pt.distance_km) / (2)::numeric) / w.max_match_km))), 5) AS locality) p)
  WHERE ((r.status = 'active'::public.request_status) AND (t.status = 'open'::public.trip_status) AND (r.buyer_id <> t.user_id) AND (r.weight_kg <= ((t.capacity_kg)::numeric - t.reserved_kg)) AND (t.depart_date >= public.match_today()) AND (NOT (EXISTS ( SELECT 1
           FROM public.matches m
          WHERE ((m.request_id = r.request_id) AND (m.trip_id = t.trip_id))))));

