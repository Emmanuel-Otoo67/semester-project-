package com.libtrack.dashboard.data;

import com.libtrack.audit.data.AuditRepository;
import com.libtrack.dashboard.api.DashboardSummary;
import com.libtrack.dashboard.api.DailyCirculation;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class DashboardRepository {
    private final JdbcTemplate jdbc;
    private final AuditRepository audit;
    public DashboardRepository(JdbcTemplate jdbc, AuditRepository audit) { this.jdbc = jdbc; this.audit = audit; }

    public DashboardSummary summary(String timezone) {
        var counts = jdbc.queryForMap("""
                select (select count(*) from books) titles,
                       (select count(*) from members where status='ACTIVE') active_members,
                       (select count(*) from book_copies where status='AVAILABLE') available_copies,
                       (select count(*) from book_copies where status='ON_LOAN') on_loan_copies,
                       (select count(*) from loans where returned_at is null and (due_at at time zone ?) < (now() at time zone ?)) overdue_loans,
                       (select count(*) from loans where returned_at is null and (due_at at time zone ?)::date = (now() at time zone ?)::date) due_today,
                       (select count(*) from holds where status in ('QUEUED','READY')) actionable_holds,
                       (select count(*) from members where member_type='STUDENT' and status='ACTIVE') registered_students,
                       (select count(*) from library_visits where checked_out_at is null) currently_inside,
                       (select count(*) from library_visits where (checked_in_at at time zone ?)::date = (now() at time zone ?)::date) today_attendance
                """, timezone, timezone, timezone, timezone, timezone, timezone);
        var circulationActivity = jdbc.query("""
                select activity_day::date as activity_date,
                       (select count(*) from loans l where (l.checked_out_at at time zone ?)::date=activity_day::date) checkouts,
                       (select count(*) from loans l where l.returned_at is not null and (l.returned_at at time zone ?)::date=activity_day::date) returns
                from generate_series((now() at time zone ?)::date - 6,
                                     (now() at time zone ?)::date,
                                     interval '1 day') activity_day
                order by activity_day
                """, (rs, row) -> new DailyCirculation(
                rs.getObject("activity_date", java.time.LocalDate.class),
                rs.getLong("checkouts"), rs.getLong("returns")), timezone, timezone, timezone, timezone);
        return new DashboardSummary(number(counts, "titles"), number(counts, "active_members"),
                number(counts, "available_copies"), number(counts, "on_loan_copies"),
                number(counts, "overdue_loans"), number(counts, "due_today"),
                number(counts, "actionable_holds"), number(counts, "registered_students"),
                number(counts, "currently_inside"), number(counts, "today_attendance"), audit.recent(8), circulationActivity);
    }
    private static long number(java.util.Map<String, Object> values, String key) { return ((Number) values.get(key)).longValue(); }
}
