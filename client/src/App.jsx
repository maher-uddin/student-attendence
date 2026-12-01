import { useEffect, useMemo, useState } from "react";
import { Activity, CalendarDays, Check, CheckCheck, ChevronDown, CircleHelp, ClipboardList, GraduationCap, LayoutDashboard, Plus, Search, Trash2, Users, X } from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong");
  return data;
}
const initials = (name = "") => name.split(" ").map(x => x[0]).slice(0,2).join("").toUpperCase();

export default function App() {
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("Overview");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", rollNumber: "", className: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [s, r] = await Promise.all([request("/students"), request(`/attendance?date=${date}`)]);
      setStudents(s); setRecords(r);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [date]);

  const recordMap = useMemo(() => new Map(records.filter(r => r.student).map(r => [r.student._id, r.status])), [records]);
  const counts = useMemo(() => {
    const present = [...recordMap.values()].filter(v => v === "Present").length;
    const absent = [...recordMap.values()].filter(v => v === "Absent").length;
    return { total: students.length, present, absent, unmarked: Math.max(students.length-present-absent,0),
      percentage: students.length ? Math.round(present/students.length*100) : 0 };
  }, [students, recordMap]);
  const filtered = students.filter(s => `${s.name} ${s.rollNumber} ${s.className}`.toLowerCase().includes(search.toLowerCase()));

  const flash = (message) => { setNotice(message); setTimeout(() => setNotice(""), 2800); };
  const addStudent = async (e) => {
    e.preventDefault();
    try {
      await request("/students", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", rollNumber: "", className: "" }); setShowAdd(false); await load(); flash("Student added successfully.");
    } catch (e) { setError(e.message); }
  };
  const removeStudent = async (student) => {
    if (!window.confirm(`Delete ${student.name} and all their attendance records?`)) return;
    try { await request(`/students/${student._id}`, { method: "DELETE" }); await load(); flash("Student removed."); }
    catch (e) { setError(e.message); }
  };
  const mark = async (studentId, status) => {
    setSaving(true); setError("");
    try {
      const next = new Map(recordMap); next.set(studentId, status);
      await request("/attendance/bulk", { method: "POST", body: JSON.stringify({
        date, records: [{ studentId, status }]
      })});
      setRecords(await request(`/attendance?date=${date}`));
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };
  const markAll = async (status) => {
    if (!students.length) return;
    setSaving(true); setError("");
    try {
      await request("/attendance/bulk", { method: "POST", body: JSON.stringify({
        date, records: students.map(s => ({ studentId: s._id, status }))
      })});
      setRecords(await request(`/attendance?date=${date}`)); flash(`All students marked ${status.toLowerCase()}.`);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><GraduationCap size={22}/></div><span>attendly</span></div>
      <div className="side-label">WORKSPACE</div>
      <nav>
        {[["Overview", LayoutDashboard], ["Students", Users], ["Attendance", ClipboardList]].map(([label, Icon]) =>
          <button key={label} className={`nav-item ${active===label?"selected":""}`} onClick={() => setActive(label)}>
            <Icon size={18}/><span>{label}</span>{label==="Students" && <span className="nav-count">{students.length}</span>}
          </button>)}
      </nav>
      <div className="sidebar-bottom"><div className="help-icon"><CircleHelp size={18}/></div><div><b>Need a hand?</b><small>Manage your class with ease.</small></div></div>
      <div className="profile"><div className="profile-avatar">AD</div><div><b>Administrator</b><small>Class coordinator</small></div><ChevronDown size={16}/></div>
    </aside>

    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><span className="today-label"><CalendarDays size={16}/>{new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</span><div className="top-avatar">AD</div></div></header>
      <section className="content">
        <div className="page-heading"><div><div className="eyebrow">CLASS MANAGEMENT</div><h1>{active === "Overview" ? "Attendance overview" : active}</h1><p>Track, manage, and stay on top of your students' attendance.</p></div>
          <button className="primary-btn" onClick={() => setShowAdd(true)}><Plus size={17}/> Add student</button></div>

        {error && <div className="alert error"><X size={16}/>{error}<button onClick={() => setError("")}><X size={15}/></button></div>}
        {notice && <div className="alert success"><Check size={16}/>{notice}</div>}

        <div className="date-row"><div><b>Daily attendance</b><span>Choose a date to view or update attendance</span></div><label className="date-input"><CalendarDays size={17}/><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div>

        <div className="stats-grid">
          <Stat icon={<Users/>} label="Total students" value={counts.total} sub="Enrolled in this class" tone="violet"/>
          <Stat icon={<CheckCheck/>} label="Present today" value={counts.present} sub={`${counts.total ? Math.round(counts.present/counts.total*100) : 0}% of total students`} tone="green"/>
          <Stat icon={<X/>} label="Absent today" value={counts.absent} sub="Students marked absent" tone="red"/>
          <Stat icon={<Activity/>} label="Attendance rate" value={`${counts.percentage}%`} sub={`${counts.unmarked} not marked yet`} tone="blue"/>
        </div>

        <div className="panel">
          <div className="panel-head"><div><h2>{active === "Students" ? "Student directory" : "Class attendance"}</h2><p>{active === "Students" ? "All students enrolled in your class" : "Mark and review attendance for each student"}</p></div>
            <div className="panel-tools"><div className="search-box"><Search size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
          </div>
          {active !== "Students" && <div className="bulk-actions"><div className="legend"><span><i className="dot present-dot"/> Present</span><span><i className="dot absent-dot"/> Absent</span><span><i className="dot pending-dot"/> Not marked</span></div><div className="bulk-buttons"><button className="outline-btn" disabled={saving || !students.length} onClick={()=>markAll("Absent")}>Mark all absent</button><button className="soft-green-btn" disabled={saving || !students.length} onClick={()=>markAll("Present")}><Check size={15}/> Mark all present</button></div></div>}
          <div className="table-wrap"><table><thead><tr><th>STUDENT</th><th>ROLL NUMBER</th><th>CLASS</th>{active !== "Students" && <th>ATTENDANCE STATUS</th>}<th className="actions-col">ACTION</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={active==="Students"?4:5} className="empty">Loading students...</td></tr> :
              filtered.length ? filtered.map((s,i) => {
                const status = recordMap.get(s._id);
                return <tr key={s._id}><td><div className="student-cell"><div className={`student-avatar avatar-${i%5}`}>{initials(s.name)}</div><div><b>{s.name}</b><small>Student</small></div></div></td><td><span className="roll">{s.rollNumber}</span></td><td>{s.className}</td>
                  {active !== "Students" && <td><div className="status-actions"><button disabled={saving} onClick={()=>mark(s._id,"Present")} className={`status-btn present ${status==="Present"?"active":""}`}><Check size={14}/> Present</button><button disabled={saving} onClick={()=>mark(s._id,"Absent")} className={`status-btn absent ${status==="Absent"?"active":""}`}><X size={14}/> Absent</button>{!status && <span className="not-marked">Not marked</span>}</div></td>}
                  <td className="actions-col"><button className="icon-btn" title="Delete student" onClick={()=>removeStudent(s)}><Trash2 size={16}/></button></td></tr>;
              }) : <tr><td colSpan={active==="Students"?4:5} className="empty">{students.length ? "No students match your search." : "No students yet. Add your first student to get started."}</td></tr>}
            </tbody></table></div>
          <div className="table-footer"><span>Showing <b>{filtered.length}</b> of <b>{students.length}</b> students</span><span className="footer-date">Records for {new Date(`${date}T00:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}</span></div>
        </div>
        <div className="bottom-note"><span className="note-icon"><Activity size={16}/></span><span><b>Stay consistent.</b> Attendance is saved automatically when you mark a student's status.</span></div>
      </section>
    </main>

    {showAdd && <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setShowAdd(false)}><form className="modal" onSubmit={addStudent}>
      <div className="modal-head"><div><div className="eyebrow">NEW ENROLLMENT</div><h2>Add a student</h2><p>Enter the student's details below.</p></div><button type="button" className="icon-btn" onClick={()=>setShowAdd(false)}><X/></button></div>
      <label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Aisha Khan"/></label>
      <label>Roll number<input required value={form.rollNumber} onChange={e=>setForm({...form,rollNumber:e.target.value})} placeholder="e.g. CS2026001"/></label>
      <label>Class / section<input required value={form.className} onChange={e=>setForm({...form,className:e.target.value})} placeholder="e.g. BCA - 2A"/></label>
      <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setShowAdd(false)}>Cancel</button><button className="primary-btn" type="submit"><Plus size={16}/> Add student</button></div>
    </form></div>}
  </div>;
}

function Stat({icon,label,value,sub,tone}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>;
}
