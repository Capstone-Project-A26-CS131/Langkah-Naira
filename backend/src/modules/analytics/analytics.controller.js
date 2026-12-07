const pool = require('../../config/db');
const { successResponse } = require('../../utils/response');

const getOverview = async (req, res, next) => {
  try {
    const { start_date, end_date, status, service_type, therapist_id, room } = req.query;
    const params = [start_date, end_date];
    const bookingConditions = [
      's.slot_date >= $1::date',
      's.slot_date <= $2::date',
    ];
    const slotConditions = [...bookingConditions];

    if (status) {
      params.push(status);
      bookingConditions.push(`b.status = $${params.length}`);
    }
    if (service_type) {
      params.push(service_type);
      bookingConditions.push(`b.service_type = $${params.length}`);
    }
    if (therapist_id) {
      params.push(therapist_id);
      bookingConditions.push(`b.therapist_id = $${params.length}`);
      slotConditions.push(`s.therapist_id = $${params.length}`);
    }
    if (room) {
      params.push(room);
      bookingConditions.push(`t.room = $${params.length}`);
      slotConditions.push(`t.room = $${params.length}`);
    }

    const query = `
      WITH filtered_bookings AS (
        SELECT b.status, b.service_type, b.therapist_id, t.name AS therapist_name,
               t.room, s.slot_date, s.start_time
        FROM bookings b
        JOIN therapist_slots s ON s.id = b.slot_id
        JOIN therapists t ON t.id = b.therapist_id
        WHERE ${bookingConditions.join(' AND ')}
      ),
      filtered_slots AS (
        SELECT s.status, s.slot_date
        FROM therapist_slots s
        JOIN therapists t ON t.id = s.therapist_id
        WHERE ${slotConditions.join(' AND ')}
      )
      SELECT
        (SELECT COUNT(*)::int FROM filtered_bookings) AS total_bookings,
        (SELECT COUNT(*) FILTER (WHERE status = 'confirmed')::int FROM filtered_bookings) AS confirmed_bookings,
        (SELECT COUNT(*) FILTER (WHERE status = 'completed')::int FROM filtered_bookings) AS completed_bookings,
        (SELECT COUNT(*) FILTER (WHERE status = 'cancelled')::int FROM filtered_bookings) AS cancelled_bookings,
        (SELECT COUNT(DISTINCT therapist_id)::int FROM filtered_bookings) AS therapists_with_bookings,
        (SELECT COUNT(DISTINCT room)::int FROM filtered_bookings) AS rooms_with_bookings,
        (SELECT COUNT(*)::int FROM filtered_slots) AS total_slots,
        (SELECT COUNT(*) FILTER (WHERE status = 'available')::int FROM filtered_slots) AS available_slots,
        (SELECT COUNT(*) FILTER (WHERE status = 'full')::int FROM filtered_slots) AS full_slots,
        (SELECT COUNT(*) FILTER (WHERE status = 'closed')::int FROM filtered_slots) AS closed_slots,
        (
          SELECT COALESCE(
            json_agg(json_build_object('date', to_char(days.day::date, 'YYYY-MM-DD'), 'count', COALESCE(daily.count, 0)) ORDER BY days.day),
            '[]'::json
          )
          FROM generate_series($1::date, $2::date, INTERVAL '1 day') AS days(day)
          LEFT JOIN (
            SELECT slot_date, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY slot_date
          ) daily ON daily.slot_date = days.day::date
        ) AS bookings_by_date,
        (
          SELECT json_agg(json_build_object('status', statuses.status, 'count', COALESCE(counts.count, 0)) ORDER BY statuses.sort_order)
          FROM (VALUES ('confirmed', 1), ('completed', 2), ('cancelled', 3)) AS statuses(status, sort_order)
          LEFT JOIN (
            SELECT status, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY status
          ) counts ON counts.status = statuses.status
        ) AS bookings_by_status,
        (
          SELECT COALESCE(json_agg(json_build_object('service_type', grouped.service_type, 'count', grouped.count) ORDER BY grouped.count DESC, grouped.service_type), '[]'::json)
          FROM (
            SELECT service_type, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY service_type
          ) grouped
        ) AS bookings_by_service,
        (
          SELECT COALESCE(json_agg(json_build_object('therapist_id', grouped.therapist_id, 'therapist_name', grouped.therapist_name, 'count', grouped.count) ORDER BY grouped.count DESC, grouped.therapist_name), '[]'::json)
          FROM (
            SELECT therapist_id, therapist_name, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY therapist_id, therapist_name
          ) grouped
        ) AS bookings_by_therapist,
        (
          SELECT COALESCE(json_agg(json_build_object('room', grouped.room, 'count', grouped.count) ORDER BY grouped.count DESC, grouped.room), '[]'::json)
          FROM (
            SELECT room, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY room
          ) grouped
        ) AS bookings_by_room,
        (
          SELECT COALESCE(json_agg(json_build_object('start_time', grouped.start_time, 'count', grouped.count) ORDER BY grouped.start_time), '[]'::json)
          FROM (
            SELECT to_char(start_time, 'HH24:MI') AS start_time, COUNT(*)::int AS count
            FROM filtered_bookings
            GROUP BY to_char(start_time, 'HH24:MI')
          ) grouped
        ) AS bookings_by_start_time,
        (
          SELECT COALESCE(json_agg(json_build_object('date', to_char(daily.slot_date, 'YYYY-MM-DD'), 'count', daily.count) ORDER BY daily.slot_date), '[]'::json)
          FROM (
            SELECT slot_date, COUNT(*)::int AS count
            FROM filtered_slots
            GROUP BY slot_date
          ) daily
        ) AS slots_by_date,
        (
          SELECT json_agg(json_build_object('status', statuses.status, 'count', COALESCE(counts.count, 0)) ORDER BY statuses.sort_order)
          FROM (VALUES ('available', 1), ('full', 2), ('closed', 3)) AS statuses(status, sort_order)
          LEFT JOIN (
            SELECT status, COUNT(*)::int AS count
            FROM filtered_slots
            GROUP BY status
          ) counts ON counts.status = statuses.status
        ) AS slots_by_status;
    `;

    const result = await pool.query(query, params);
    const row = result.rows[0];

    return successResponse(res, 'Ringkasan analytics berhasil diambil.', {
      period: { start_date, end_date },
      calculated_at: new Date().toISOString(),
      filters: {
        status: status || null,
        service_type: service_type || null,
        therapist_id: therapist_id || null,
        room: room || null,
      },
      summary: {
        total_bookings: row.total_bookings,
        confirmed_bookings: row.confirmed_bookings,
        completed_bookings: row.completed_bookings,
        cancelled_bookings: row.cancelled_bookings,
        therapists_with_bookings: row.therapists_with_bookings,
        rooms_with_bookings: row.rooms_with_bookings,
        total_slots: row.total_slots,
        available_slots: row.available_slots,
        full_slots: row.full_slots,
        closed_slots: row.closed_slots,
      },
      series: {
        bookings_by_date: row.bookings_by_date,
        bookings_by_status: row.bookings_by_status,
        bookings_by_service: row.bookings_by_service,
        bookings_by_therapist: row.bookings_by_therapist,
        bookings_by_room: row.bookings_by_room,
        bookings_by_start_time: row.bookings_by_start_time,
        slots_by_date: row.slots_by_date,
        slots_by_status: row.slots_by_status,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getOverview,
};
