import sqlite3
from datetime import date

import pandas as pd
import streamlit as st

DB_PATH = "attendance.db"


def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            roll_number TEXT UNIQUE NOT NULL,
            class_name TEXT NOT NULL
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            date TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('Present', 'Absent')),
            UNIQUE(student_id, date),
            FOREIGN KEY(student_id) REFERENCES students(id)
        )
        """
    )
    conn.commit()
    conn.close()


def get_students():
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query("SELECT id, name, roll_number, class_name FROM students ORDER BY name", conn)
    conn.close()
    return df


def add_student(name, roll_number, class_name):
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            "INSERT INTO students (name, roll_number, class_name) VALUES (?, ?, ?)",
            (name, roll_number, class_name),
        )
        conn.commit()
        return True, "Student added."
    except sqlite3.IntegrityError:
        return False, "Roll number already exists."
    finally:
        conn.close()


def delete_student(student_id):
    conn = sqlite3.connect(DB_PATH)
    conn.execute("DELETE FROM attendance WHERE student_id = ?", (student_id,))
    conn.execute("DELETE FROM students WHERE id = ?", (student_id,))
    conn.commit()
    conn.close()


def get_attendance_for_date(selected_date):
    conn = sqlite3.connect(DB_PATH)
    query = """
        SELECT s.id, s.name, s.roll_number, s.class_name, a.status
        FROM students s
        LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
        ORDER BY s.name
    """
    df = pd.read_sql_query(query, conn, params=(selected_date,))
    conn.close()
    df["status"] = df["status"].fillna("Unmarked")
    return df


def save_attendance(selected_date, records):
    conn = sqlite3.connect(DB_PATH)
    for student_id, status in records:
        if status in ("Present", "Absent"):
            conn.execute(
                """
                INSERT INTO attendance (student_id, date, status)
                VALUES (?, ?, ?)
                ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status
                """,
                (student_id, selected_date, status),
            )
    conn.commit()
    conn.close()


def get_summary(selected_date):
    conn = sqlite3.connect(DB_PATH)
    total = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    row = conn.execute(
        """
        SELECT
            SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent,
            COUNT(*) AS marked
        FROM attendance
        WHERE date = ?
        """,
        (selected_date,),
    ).fetchone()
    conn.close()
    present = row[0] or 0
    absent = row[1] or 0
    marked = row[2] or 0
    unmarked = max(total - marked, 0)
    percentage = round((present / total) * 100) if total else 0
    return total, present, absent, unmarked, percentage


def get_records_by_date(selected_date):
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query(
        """
        SELECT s.name, s.roll_number, s.class_name, a.date, a.status
        FROM attendance a
        JOIN students s ON s.id = a.student_id
        WHERE a.date = ?
        ORDER BY s.name
        """,
        conn,
        params=(selected_date,),
    )
    conn.close()
    return df


st.set_page_config(page_title="Student Attendance Tracker", layout="wide")
init_db()

st.title("Student Attendance Tracker")

selected_date = st.sidebar.date_input("Select date", value=date.today()).isoformat()

# Dashboard
total, present, absent, unmarked, percentage = get_summary(selected_date)
col1, col2, col3, col4, col5 = st.columns(5)
col1.metric("Total Students", total)
col2.metric("Present", present)
col3.metric("Absent", absent)
col4.metric("Unmarked", unmarked)
col5.metric("Attendance %", f"{percentage}%")

st.divider()

# Add student
with st.expander("Add Student", expanded=False):
    with st.form("add_student_form"):
        name = st.text_input("Name")
        roll_number = st.text_input("Roll Number")
        class_name = st.text_input("Class")
        submitted = st.form_submit_button("Add Student")
        if submitted:
            if not name or not roll_number or not class_name:
                st.error("Name, roll number and class are required.")
            else:
                success, message = add_student(name.strip(), roll_number.strip(), class_name.strip())
                if success:
                    st.success(message)
                    st.rerun()
                else:
                    st.error(message)

# Manage students
st.subheader("Students")
students_df = get_students()
if students_df.empty:
    st.info("No students yet. Add one above.")
else:
    st.dataframe(students_df, use_container_width=True, hide_index=True)
    delete_id = st.selectbox(
        "Delete a student",
        options=students_df["id"].tolist(),
        format_func=lambda x: students_df.loc[students_df["id"] == x, "name"].iloc[0],
    )
    if st.button("Delete Student"):
        delete_student(delete_id)
        st.success("Student deleted.")
        st.rerun()

st.divider()

# Mark attendance
st.subheader(f"Mark Attendance — {selected_date}")
attendance_df = get_attendance_for_date(selected_date)
if attendance_df.empty:
    st.info("No students to mark attendance for.")
else:
    edited = st.data_editor(
        attendance_df,
        column_config={
            "id": st.column_config.NumberColumn("ID", disabled=True),
            "name": st.column_config.TextColumn("Name", disabled=True),
            "roll_number": st.column_config.TextColumn("Roll Number", disabled=True),
            "class_name": st.column_config.TextColumn("Class", disabled=True),
            "status": st.column_config.SelectboxColumn(
                "Status",
                options=["Unmarked", "Present", "Absent"],
                required=True,
            ),
        },
        hide_index=True,
        use_container_width=True,
        key=f"attendance_editor_{selected_date}",
    )
    if st.button("Save Attendance"):
        records = [
            (int(row["id"]), row["status"])
            for _, row in edited.iterrows()
            if row["status"] in ("Present", "Absent")
        ]
        save_attendance(selected_date, records)
        st.success("Attendance saved.")
        st.rerun()

st.divider()

# View records
st.subheader(f"Attendance Records — {selected_date}")
records_df = get_records_by_date(selected_date)
if records_df.empty:
    st.info("No attendance records for this date.")
else:
    st.dataframe(records_df, use_container_width=True, hide_index=True)
