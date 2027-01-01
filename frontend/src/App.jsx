import React, { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";

// MediCare — Stage 19. Existing Express / Firestore API contract is unchanged.
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");
const TOKEN_KEY = "medicareToken";
const STATUSES = ["Pending", "Confirmed", "Completed", "Cancelled"];
const EMPTY_DOCTOR = { name: "", specialty: "", experience: "", availableTime: "" };
const EMPTY_ACCOUNT = { doctorId: "", email: "", password: "" };
const ROLES = ["admin", "doctor", "patient"];

const list = (value) => Array.isArray(value) ? value : [];
const statusOf = (appointment) => appointment.status || "Pending";
const titleCase = (value) => String(value || "").replace(/^./, (c) => c.toUpperCase());
const initials = (name) => String(name || "M")
  .replace(/^Dr\.?\s+/i, "").trim().split(/\s+/).slice(0, 2)
  .map((part) => part[0] || "").join("").toUpperCase() || "M";
const localDate = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};
function formatDate(value) {
  if (!value) return "Not selected";
  const date = new Date(value + "T00:00:00");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function formatTimestamp(value) {
  if (!value) return "Not available";
  const seconds = value?._seconds ?? value?.seconds;
  const date = new Date(typeof seconds === "number" ? seconds * 1000 : value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString("en-IN");
}
function errorText(error) {
  return error instanceof TypeError
    ? "Unable to connect to the MediCare backend. Check that it is running and try again."
    : error?.message || "Something went wrong. Please try again.";
}
const feedback = (type, message) => ({ type, message });
const afterSave = (message, refreshed) => refreshed
  ? feedback("success", message)
  : feedback("warning", message + " Some data could not refresh. Use the Refresh button before trying again.");

// All authorization decisions are made by the existing backend, not by these UI controls.
async function api(path, { token, method = "GET", body, signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(API_URL + path, {
    method, headers, signal, ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw error;
    data = null;
  }
  if (!response.ok) {
    if (response.status === 401 && token && localStorage.getItem(TOKEN_KEY) === token) {
      window.dispatchEvent(new Event("medicare:session-expired"));
    }
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  if (!data) throw new Error("The server returned an unexpected response. Refresh to verify the result.");
  return data;
}

// Reusable loading/error state. An outdated request cannot overwrite a newer one.
function useResource(path, token, { initial = null, automatic = true } = {}) {
  const [state, setState] = useState({ path, token, data: initial, loading: Boolean(path && automatic), error: "" });
  const controller = useRef(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controller.current?.abort(); };
  }, []);
  const reload = useCallback(async () => {
    if (!path || !mounted.current) return false;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setState((previous) => ({
      path, token, data: previous.path === path && previous.token === token ? previous.data : null,
      loading: true, error: ""
    }));
    try {
      const data = await api(path, { token, signal: request.signal });
      if (request.signal.aborted || controller.current !== request) return false;
      setState({ path, token, data, loading: false, error: "" });
      return true;
    } catch (error) {
      if (request.signal.aborted || controller.current !== request) return false;
      setState((previous) => ({ ...previous, loading: false, error: errorText(error) }));
      return false;
    }
  }, [path, token]);
  useEffect(() => {
    if (automatic && path) reload();
    return () => controller.current?.abort();
  }, [reload, automatic, path]);
  const current = state.path === path && state.token === token
    ? state : { data: null, loading: Boolean(path && automatic), error: "" };
  return { ...current, reload };
}

// Reusable mutation state. The ref also prevents rapid repeated submissions.
function useAction() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const run = async (operation) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setResult(null);
    try {
      const next = await operation();
      if (mounted.current) setResult(next || feedback("success", "Changes saved."));
      return true;
    } catch (error) {
      if (mounted.current) setResult(feedback("error", errorText(error)));
      return false;
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return { busy, result, run, clear: () => setResult(null), setResult };
}

function Feedback({ result }) {
  if (!result?.message) return null;
  const type = result.type || "neutral";
  return <div className={`feedback-message feedback-${type}`} role={type === "error" ? "alert" : "status"}>
    <span className="feedback-icon" aria-hidden="true">{{ success: "✓", error: "!", warning: "!", info: "i", neutral: "i" }[type] || "i"}</span>
    <span>{result.message}</span>
  </div>;
}
function Loading({ children = "Loading information..." }) {
  return <div className="feedback-loading" role="status"><span className="spinner" aria-hidden="true" />{children}</div>;
}
function Button({ children, busy = false, busyText = "Please wait...", variant = "primary", disabled, type = "button", className = "", ...props }) {
  return <button {...props} type={type} className={`button button-${variant} ${className}`} disabled={disabled || busy} aria-busy={busy}>
    {busy ? <><span className="spinner" aria-hidden="true" />{busyText}</> : children}
  </button>;
}
function Field({ label, hint, children, className = "" }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
function Empty({ icon = "·", title, children }) {
  return <div className="empty-state"><span className="empty-icon" aria-hidden="true">{icon}</span><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
function Section({ id, title, description, icon, action, className = "", children }) {
  return <section id={id} className={`panel ${className}`}>
    <div className="section-header">
      {icon && <span className="section-icon" aria-hidden="true">{icon}</span>}
      <div className="section-heading"><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {action && <div className="section-action">{action}</div>}
    </div>
    {children}
  </section>;
}
function Status({ value }) {
  const status = value || "Pending";
  const color = STATUSES.includes(status) ? status.toLowerCase() : "unknown";
  return <span className={`status-badge status-${color}`}><span aria-hidden="true" />{status}</span>;
}
function RoleBadge({ role }) {
  return <span className={`role-badge role-${role}`}>{titleCase(role)}</span>;
}
function ResourceFeedback({ resource, label }) {
  return <>
    {resource.loading && <Loading>{label || "Loading information..."}</Loading>}
    {resource.error && <><Feedback result={feedback("error", resource.error)} /><Button variant="secondary" onClick={resource.reload}>Try Again</Button></>}
  </>;
}

function AuthScreen({ onLogin, initialMessage }) {
  const [page, setPage] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const action = useAction();
  const [welcomeMessage, setWelcomeMessage] = useState(initialMessage);
  const registering = page === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setWelcomeMessage(null);
    await action.run(async () => {
      const data = await api(registering ? "/auth/register" : "/auth/login", {
        method: "POST", body: registering ? { name, email, password } : { email, password }
      });
      if (registering) {
        setPage("login");
        setName("");
        setPassword("");
        setShowPassword(false);
        return feedback("success", "Registration successful! Please log in.");
      }
      if (!data.token) throw new Error("The server did not return a login token.");
      // Confirm the session through the existing protected dashboard endpoint.
      const dashboard = await api("/dashboard", { token: data.token });
      if (!ROLES.includes(dashboard.user?.role)) throw new Error("Invalid account role.");
      onLogin(data.token, dashboard);
      return feedback("success", "Login successful.");
    });
  }

  return <div className="medicare-app auth-page">
    <div className="auth-brand-panel">
      <div className="auth-brand-logo"><span className="brand-mark" aria-hidden="true">✚</span><span>MediCare</span></div>
      <div className="brand-copy">
        <span className="brand-label">Hospital Management System</span>
        <h1>Better healthcare<br />starts here.</h1>
        <p>Book appointments, manage schedules and keep your care information organized in one place.</p>
        <div className="auth-features">
          {["Easy appointment booking", "Role-based patient record access", "Connected healthcare management", "Appointment status updates"].map((item) =>
            <div key={item}><span aria-hidden="true">✓</span>{item}</div>)}
        </div>
      </div>
      <footer>© {new Date().getFullYear()} MediCare · College demonstration project</footer>
    </div>
    <div className="auth-form-panel">
      <div className="auth-card">
        <h2>{registering ? "Create your account" : "Welcome back!"}</h2>
        <p className="muted">{registering ? "Register as a patient to book and manage appointments." : "Sign in to access your MediCare dashboard."}</p>
        <form onSubmit={handleSubmit} className="form-stack">
          <fieldset disabled={action.busy}>
            {registering && <Field label="Full Name"><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Enter your full name" maxLength={80} required /></Field>}
            <Field label="Email Address"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Enter your email address" required /></Field>
            <Field label="Password" hint={registering ? "Must contain at least 8 characters." : undefined}>
              <div className="password-wrap"><input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={registering ? "new-password" : "current-password"} placeholder="Enter your password" minLength={registering ? 8 : undefined} required />
                <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button>
              </div>
            </Field>
            <Button type="submit" className="full-width" busy={action.busy} busyText={registering ? "Creating account..." : "Signing in..."}>{registering ? "Create Account" : "Sign In"}</Button>
          </fieldset>
        </form>
        <Feedback result={action.result || welcomeMessage} />
        <div className="auth-switch">{registering ? "Already have an account?" : "Don't have an account?"}{" "}
          <button type="button" className="text-button" disabled={action.busy} onClick={() => {
            setPage(registering ? "login" : "register"); setPassword(""); setShowPassword(false); action.clear(); setWelcomeMessage(null);
          }}>{registering ? "Sign in" : "Create an account"}</button>
        </div>
        <p className="auth-note">Use fictional information for this demonstration.</p>
      </div>
    </div>
  </div>;
}

const NAV = {
  admin: [["dashboard-home", "Overview", "▦"], ["appointments", "Appointments", "▤"], ["doctor-management", "Manage Doctors", "✚"], ["registered-users", "Registered Users", "♙"], ["patient-records", "Patient Records", "▧"], ["reports", "Reports", "▥"]],
  doctor: [["dashboard-home", "Overview", "▦"], ["appointments", "My Appointments", "▤"], ["patient-records", "Patient Records", "▧"], ["doctor-profile", "My Profile", "♙"]],
  patient: [["dashboard-home", "Overview", "▦"], ["book-appointment", "Book Appointment", "+"], ["appointments", "My Appointments", "▤"], ["notifications", "Notifications", "●"], ["patient-profile", "My Profile", "♙"]]
};
function Sidebar({ user, unread, onLogout }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("dashboard-home");
  const links = NAV[user.role] || [];
  return <aside className="dashboard-sidebar">
    <div className="sidebar-brand"><span className="brand-mark" aria-hidden="true">✚</span><div><strong>MediCare</strong><small>Hospital Management</small></div>
      <button className="mobile-menu-toggle" type="button" aria-expanded={open} aria-controls="sidebar-navigation" onClick={() => setOpen((value) => !value)}>{open ? "Close" : "Menu"}</button>
    </div>
    <nav id="sidebar-navigation" aria-label="Dashboard navigation" className={`sidebar-navigation ${open ? "is-open" : ""}`}>
      <p className="sidebar-role">{titleCase(user.role)} portal</p>
      {links.map(([id, label, icon]) => <a key={id} href={`#${id}`} className={`sidebar-link ${active === id ? "active" : ""}`} aria-current={active === id ? "location" : undefined} onClick={() => { setActive(id); setOpen(false); }}>
        <span className="nav-icon" aria-hidden="true">{icon}</span><span>{label}</span>{id === "notifications" && unread > 0 && <span className="nav-count">{unread}</span>}
      </a>)}
    </nav>
    <div className="sidebar-bottom">
      <div className="sidebar-user"><span className="avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><small>{titleCase(user.role)}</small></div></div>
      <Button variant="dark-danger" onClick={onLogout}>↪ Logout</Button>
    </div>
  </aside>;
}
function StatCard({ label, value, tone = "teal", icon = "▦" }) {
  return <article className={`stat-card tone-${tone}`}><span className="stat-icon" aria-hidden="true">{icon}</span><p>{label}</p><strong>{value ?? "—"}</strong></article>;
}
function Stats({ appointments, user }) {
  const count = (status) => appointments.filter((appointment) => statusOf(appointment) === status).length;
  const active = appointments.filter((appointment) => ["Pending", "Confirmed"].includes(statusOf(appointment)));
  const today = localDate();
  return <>
    <div className="stats-grid">
      <StatCard label="Total Appointments" value={appointments.length} icon="▦" />
      <StatCard label="Pending" value={count("Pending")} tone="amber" icon="◷" />
      <StatCard label="Confirmed" value={count("Confirmed")} tone="blue" icon="✓" />
      <StatCard label="Completed" value={count("Completed")} tone="green" icon="✓" />
      <StatCard label="Cancelled" value={count("Cancelled")} tone="red" icon="×" />
    </div>
    {user.role === "doctor" && <div className="stats-grid doctor-stats">
      <StatCard label="Today's Appointments" value={appointments.filter((a) => a.date === today).length} icon="▦" />
      <StatCard label="Upcoming Appointments" value={appointments.filter((a) => a.date > today).length} tone="blue" icon="→" />
      <StatCard label="Active Appointments" value={active.length} tone="amber" icon="◷" />
    </div>}
  </>;
}

function AppointmentTable({ user, appointments, resource, refreshRelated, token }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [date, setDate] = useState("");
  const [updating, setUpdating] = useState("");
  const action = useAction();
  const canManage = user.role === "admin" || user.role === "doctor";
  const searchValue = search.trim().toLowerCase();
  const filtered = appointments.filter((a) => (
    [a.patientName, a.doctorName].some((value) => String(value || "").toLowerCase().includes(searchValue)) &&
    (status === "All" || statusOf(a) === status) && (!date || a.date === date)
  ));
  async function updateStatus(appointmentId, nextStatus) {
    if (action.busy) return;
    if (nextStatus === "Cancelled" && !window.confirm("Cancel this appointment?")) return;
    setUpdating(appointmentId);
    await action.run(async () => {
      const data = await api(`/appointments/${encodeURIComponent(appointmentId)}/status`, { token, method: "PATCH", body: { status: nextStatus } });
      return afterSave(data.message || "Appointment status updated.", await refreshRelated());
    });
    setUpdating("");
  }
  return <Section id="appointments" title={user.role === "doctor" ? "My Patient Appointment History" : user.role === "patient" ? "My Appointments" : "Appointments"} icon="▤"
    action={<Button variant="secondary" onClick={resource.reload} busy={resource.loading}>Refresh</Button>}>
    <ResourceFeedback resource={resource} label="Refreshing appointments..." />
    <Feedback result={action.result} />
    <div className="filters">
      <Field label="Search"><input type="search" placeholder="Patient or doctor name" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
      <Field label="Status"><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="All">All statuses</option>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></Field>
      <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Button variant="secondary" onClick={() => { setSearch(""); setStatus("All"); setDate(""); }}>Clear Filters</Button>
    </div>
    {!filtered.length ? <Empty icon="▤" title="No matching appointments">{appointments.length ? "Try changing your search or filters." : "Your appointments will appear here."}</Empty> :
      <div className="table-scroll" role="region" aria-label="Appointments table" tabIndex={0}>
        <table><thead><tr><th scope="col">Patient</th><th scope="col">Doctor</th><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Status</th>{canManage && <th scope="col">Actions</th>}</tr></thead>
          <tbody>{filtered.map((a) => <tr key={a.id}>
            <td className="table-name">{a.patientName}</td><td>{a.doctorName}</td><td className="nowrap">{formatDate(a.date)}</td><td className="nowrap">{a.time || "Not specified"}</td><td><Status value={statusOf(a)} /></td>
            {canManage && <td><div className="table-actions">{[["Confirmed", "Confirm", "blue"], ["Completed", "Complete", "green"], ["Cancelled", "Cancel", "danger"]].map(([next, label, variant]) =>
              <Button key={next} variant={variant} className="small-button" disabled={action.busy || statusOf(a) === next} onClick={() => updateStatus(a.id, next)}>{updating === a.id && action.busy ? "…" : label}</Button>)}</div></td>}
          </tr>)}</tbody>
        </table>
      </div>}
    <p className="table-footer">Showing {filtered.length} of {appointments.length} appointments</p>
  </Section>;
}

function Booking({ user, token, doctorsResource, refreshRelated }) {
  const [doctorName, setDoctorName] = useState("");
  const [date, setDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const action = useAction();
  const doctorList = list(doctorsResource.data?.doctors);
  const validDoctor = doctorList.some((d) => d.name === doctorName);
  const slotPath = validDoctor && date ? `/available-slots?doctorName=${encodeURIComponent(doctorName)}&date=${encodeURIComponent(date)}` : null;
  const slots = useResource(slotPath, token);
  const available = list(slots.data?.availableSlots);
  const valid = validDoctor && date && date >= localDate() && available.includes(selectedTime) && !slots.loading && !slots.error;
  function changeSelection(setter, value) {
    setter(value); setSelectedTime(""); action.clear();
  }
  async function bookAppointment(event) {
    event.preventDefault();
    if (!valid) { action.setResult(feedback("error", "Please select a doctor, a valid date and an available time.")); return; }
    await action.run(async () => {
      try {
        await api("/appointments", { token, method: "POST", body: { doctorName, date, time: selectedTime } });
      } catch (error) {
        setSelectedTime("");
        await slots.reload();
        if (error instanceof TypeError) return feedback("error", "Connection lost during booking. Check your appointment history before trying again.");
        throw error;
      }
      setDoctorName(""); setDate(""); setSelectedTime("");
      return afterSave("Appointment booked successfully! It is awaiting confirmation.", await refreshRelated());
    });
  }
  return <Section id="book-appointment" title="Book an Appointment" icon="+" description="Choose a doctor, date and available consultation time.">
    <ResourceFeedback resource={doctorsResource} label="Loading registered doctors..." />
    <div className="booking-progress">{[["Doctor", validDoctor], ["Date", Boolean(date)], ["Time", Boolean(selectedTime && valid)]].map(([label, done], index) =>
      <div key={label} className={`booking-step ${done ? "done" : ""}`}><span>{done ? "✓" : index + 1}</span>{label}</div>)}</div>
    <form className="booking-layout" onSubmit={bookAppointment}>
      <fieldset disabled={action.busy} className="form-stack">
        <Field label="Select Doctor"><select value={doctorName} onChange={(e) => changeSelection(setDoctorName, e.target.value)} required>
          <option value="">Choose a doctor</option>{doctorList.map((d) => <option key={d.id} value={d.name}>{d.name} — {d.specialty}</option>)}
        </select></Field>
        <Field label="Appointment Date"><input type="date" value={date} min={localDate()} disabled={!validDoctor} onChange={(e) => changeSelection(setDate, e.target.value)} required /></Field>
        <div><h3 className="field-heading" id="booking-time-label">Available Time Slots</h3>
          {!slotPath ? <div className="inline-info">Select a doctor and date to view available times.</div> : slots.loading ? <Loading>Loading available times...</Loading> : slots.error ? <ResourceFeedback resource={slots} /> :
            available.length === 0 ? <Feedback result={feedback("warning", "No available time slots. Please select another date or doctor.")} /> :
            <div className="time-grid" role="group" aria-labelledby="booking-time-label">{available.map((time) =>
              <button key={time} type="button" aria-pressed={selectedTime === time} className={`time-slot ${selectedTime === time ? "selected" : ""}`} onClick={() => { setSelectedTime(time); action.clear(); }}>{time}</button>)}</div>}
        </div>
      </fieldset>
      <div className="booking-summary">
        <h3>Appointment Summary</h3>
        <dl><div><dt>Patient</dt><dd>{user.name}</dd></div><div><dt>Doctor</dt><dd>{doctorName || "Not selected"}</dd></div><div><dt>Date</dt><dd>{formatDate(date)}</dd></div><div><dt>Time</dt><dd>{selectedTime || "Not selected"}</dd></div></dl>
        <Button type="submit" disabled={!valid} busy={action.busy} busyText="Booking..." className="full-width">Confirm Appointment Booking</Button>
        <p className="muted fine-print">Your appointment will be submitted for confirmation.</p>
      </div>
    </form>
    <Feedback result={action.result} />
  </Section>;
}

function DoctorFields({ value, onChange, editing = false }) {
  const update = (key, next) => onChange({ ...value, [key]: next });
  return <>
    {!editing && <Field label="Doctor Name"><input value={value.name} onChange={(e) => update("name", e.target.value)} placeholder="Dr. Example Name" required /></Field>}
    <Field label="Specialty"><input value={value.specialty || ""} onChange={(e) => update("specialty", e.target.value)} placeholder="Example: Cardiologist" required /></Field>
    <Field label="Experience"><input value={value.experience || ""} onChange={(e) => update("experience", e.target.value)} placeholder="Example: 5 years" required /></Field>
    <Field label="Available Time" hint="Use AM/PM, for example 9:00 AM - 1:00 PM."><input value={value.availableTime || ""} onChange={(e) => update("availableTime", e.target.value)} placeholder="9:00 AM - 1:00 PM" required /></Field>
  </>;
}
function DoctorManagement({ token, resource, refreshUsers }) {
  const doctors = list(resource.data?.doctors);
  const [newDoctor, setNewDoctor] = useState(EMPTY_DOCTOR);
  const [account, setAccount] = useState(EMPTY_ACCOUNT);
  const [editId, setEditId] = useState("");
  const [editData, setEditData] = useState({});
  const [deletingId, setDeletingId] = useState("");
  const add = useAction(), create = useAction(), edit = useAction(), remove = useAction();
  const busy = add.busy || create.busy || edit.busy || remove.busy;
  async function addDoctor(event) {
    event.preventDefault();
    await add.run(async () => {
      await api("/doctors", { token, method: "POST", body: newDoctor });
      setNewDoctor(EMPTY_DOCTOR);
      return afterSave("Doctor added successfully!", await resource.reload());
    });
  }
  async function createDoctorAccount(event) {
    event.preventDefault();
    await create.run(async () => {
      await api(`/doctors/${encodeURIComponent(account.doctorId)}/account`, { token, method: "POST", body: { email: account.email, password: account.password } });
      setAccount(EMPTY_ACCOUNT);
      const refreshed = await Promise.all([refreshUsers(), resource.reload()]);
      return afterSave("Doctor login account created successfully!", refreshed.every(Boolean));
    });
  }
  async function updateDoctor(event) {
    event.preventDefault();
    await edit.run(async () => {
      await api(`/doctors/${encodeURIComponent(editId)}`, { token, method: "PATCH", body: editData });
      setEditId("");
      return afterSave("Doctor details updated successfully!", await resource.reload());
    });
  }
  async function deleteDoctor(doctor) {
    if (!window.confirm(`Delete ${doctor.name}? This cannot be undone.`)) return;
    setDeletingId(doctor.id);
    await remove.run(async () => {
      await api(`/doctors/${encodeURIComponent(doctor.id)}`, { token, method: "DELETE" });
      if (editId === doctor.id) setEditId("");
      if (account.doctorId === doctor.id) setAccount(EMPTY_ACCOUNT);
      return afterSave("Doctor deleted successfully!", await resource.reload());
    });
    setDeletingId("");
  }
  return <Section id="doctor-management" title="Doctor Management" icon="✚" description="Manage registered doctors, working hours and login accounts."
    action={<Button variant="secondary" busy={resource.loading} disabled={busy} onClick={resource.reload}>Refresh</Button>}>
    <ResourceFeedback resource={resource} label="Loading doctors..." />
    <div className="management-grid">
      <form className="subpanel form-stack" onSubmit={addDoctor}>
        <h3>Add New Doctor</h3>
        <fieldset disabled={busy}><DoctorFields value={newDoctor} onChange={setNewDoctor} />
          <Button type="submit" busy={add.busy} busyText="Adding doctor...">+ Add Doctor</Button></fieldset>
        <Feedback result={add.result} />
      </form>
      <form className="subpanel form-stack" onSubmit={createDoctorAccount}>
        <h3>Create Doctor Login Account</h3>
        <fieldset disabled={busy}>
          <Field label="Registered Doctor"><select value={account.doctorId} onChange={(e) => setAccount({ ...account, doctorId: e.target.value })} required><option value="">Choose a doctor</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Doctor Email"><input type="email" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} placeholder="doctor@example.test" autoComplete="off" required /></Field>
          <Field label="Temporary Password" hint="Minimum 8 characters. Use a fictional demo account."><input type="password" value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} autoComplete="new-password" minLength={8} placeholder="Enter temporary password" required /></Field>
          <Button type="submit" busy={create.busy} busyText="Creating account..." disabled={!doctors.length}>Create Doctor Account</Button>
        </fieldset>
        <Feedback result={create.result} />
      </form>
    </div>
    <div className="list-heading"><h3>Registered Doctors</h3><span className="count-pill">{doctors.length} doctors</span></div>
    {!editId && <Feedback result={edit.result} />}<Feedback result={remove.result} />
    {!resource.loading && !resource.error && !doctors.length && <Empty icon="✚" title="No registered doctors">Add a doctor to get started.</Empty>}
    <div className="doctor-cards-grid">{doctors.map((d) => <article className="doctor-card" key={d.id}>
      <div className="identity"><span className="avatar">{initials(d.name)}</span><div><h3>{d.name}</h3><span className="specialty-badge">{d.specialty || "Not specified"}</span></div></div>
      <dl className="detail-list"><div><dt>Experience</dt><dd>{d.experience || "Not specified"}</dd></div><div><dt>Available Hours</dt><dd>{d.availableTime || "Not specified"}</dd></div></dl>
      <div className="button-row">
        <Button variant="secondary" disabled={busy} onClick={() => { setEditId(d.id); setEditData({ specialty: d.specialty, experience: d.experience, availableTime: d.availableTime }); edit.clear(); }}>Edit Doctor</Button>
        <Button variant="danger" disabled={busy} busy={remove.busy && deletingId === d.id} busyText="Deleting..." onClick={() => deleteDoctor(d)}>Delete Doctor</Button>
      </div>
      {editId === d.id && <form className="edit-form form-stack" onSubmit={updateDoctor}>
        <h4>Edit Doctor Details</h4>
        <fieldset disabled={busy}>
          <DoctorFields editing value={editData} onChange={setEditData} />
          <div className="button-row"><Button type="submit" busy={edit.busy} busyText="Saving...">Save Changes</Button><Button variant="secondary" onClick={() => { setEditId(""); edit.clear(); }}>Cancel</Button></div>
        </fieldset><Feedback result={edit.result} />
      </form>}
    </article>)}</div>
  </Section>;
}

function RegisteredUsers({ resource }) {
  const users = list(resource.data?.users);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("All");
  const filtered = users.filter((u) => (role === "All" || u.role === role) &&
    [u.name, u.email].some((value) => String(value || "").toLowerCase().includes(search.toLowerCase().trim())));
  return <Section id="registered-users" title="Registered Users" icon="♙" description="View and filter the registered accounts."
    action={<Button variant="secondary" busy={resource.loading} onClick={resource.reload}>View / Refresh Users</Button>}>
    <ResourceFeedback resource={resource} label="Loading registered users..." />
    <div className="filters user-filters">
      <Field label="Search users"><input type="search" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
      <Field label="Account Role"><select value={role} onChange={(e) => setRole(e.target.value)}><option>All</option>{ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</select></Field>
    </div>
    {!resource.loading && !resource.error && !filtered.length && <Empty icon="♙" title="No matching users">Try another search or role.</Empty>}
    {!!filtered.length && <div className="table-scroll" role="region" aria-label="Registered users table" tabIndex={0}><table><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th></tr></thead><tbody>
      {filtered.map((u) => <tr key={u.id}><td><div className="table-identity"><span className="avatar small-avatar">{initials(u.name)}</span><strong>{u.name}</strong></div></td><td>{u.email}</td><td><RoleBadge role={u.role} /></td></tr>)}
    </tbody></table></div>}
    <p className="table-footer">Showing {filtered.length} of {users.length} users</p>
  </Section>;
}

function PatientRecords({ user, token, resource }) {
  const patients = list(resource.data?.patients);
  const [patientEmail, setPatientEmail] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState("");
  const [search, setSearch] = useState("");
  const action = useAction();
  const editorRef = useRef(null);
  const selected = patients.some((patient) => patient.email === patientEmail) ? patientEmail : "";
  const selectedPatient = patients.find((patient) => patient.email === selected);
  const validNote = !editingId || list(selectedPatient?.records).some((record) => record.id === editingId);
  function cancelEdit() { setEditingId(""); setNote(""); setPatientEmail(""); action.clear(); }
  function startEdit(patient, record) {
    setPatientEmail(patient.email); setNote(record.demoNote || ""); setEditingId(record.id); action.clear();
    editorRef.current?.scrollIntoView({ block: "start" });
  }
  async function savePatientRecord(event) {
    event.preventDefault();
    if (!selected || !validNote || !note.trim()) return;
    await action.run(async () => {
      const data = await api(editingId ? `/patient-records/${encodeURIComponent(editingId)}` : "/patient-records", {
        token, method: editingId ? "PATCH" : "POST", body: editingId ? { demoNote: note } : { patientEmail: selected, demoNote: note }
      });
      setNote(""); setEditingId("");
      return afterSave(data.message || "Demo note saved successfully!", await resource.reload());
    });
  }
  const filtered = patients.filter((p) => [p.name, p.email].some((v) => String(v || "").toLowerCase().includes(search.toLowerCase().trim())));
  return <Section id="patient-records" title="Patient Records" icon="▧" description="View permitted patient information and manage fictional demonstration notes."
    action={<Button variant="secondary" busy={resource.loading} disabled={action.busy} onClick={resource.reload}>Refresh Records</Button>}>
    <ResourceFeedback resource={resource} label="Loading patient records..." />
    <div className="subpanel record-editor" ref={editorRef}>
      <h3>{editingId ? "Edit Demo Note" : "Add New Demo Note"}</h3>
      <form className="form-stack" onSubmit={savePatientRecord}>
        <fieldset disabled={action.busy}>
          <Field label="Select Patient"><select value={selected} onChange={(e) => { setPatientEmail(e.target.value); action.clear(); }} disabled={Boolean(editingId)} required><option value="">Choose a patient</option>{patients.map((p) => <option key={p.id} value={p.email}>{p.name} — {p.email}</option>)}</select></Field>
          <Field label="Demo Note"><textarea rows={5} maxLength={1000} placeholder="Enter a fictional demonstration note..." value={note} onChange={(e) => setNote(e.target.value)} required /></Field>
          <p className="character-count">{note.length}/1000 characters</p>
          {!validNote && <Feedback result={feedback("warning", "This note is no longer available. Cancel editing and refresh the records.")} />}
          <div className="button-row"><Button type="submit" disabled={!selected || !validNote || !note.trim()} busy={action.busy} busyText="Saving...">{editingId ? "Update Demo Note" : "Save Demo Note"}</Button>{editingId && <Button variant="secondary" onClick={cancelEdit}>Cancel Editing</Button>}</div>
        </fieldset>
      </form>
      <Feedback result={action.result} />
    </div>
    <div className="list-heading"><h3>Registered Patients</h3><span className="count-pill">{patients.length} patients</span></div>
    <Field label="Search patients"><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Patient name or email" /></Field>
    {!resource.loading && !resource.error && !filtered.length && <Empty icon="♙" title="No matching patients">Only patients permitted by your account are shown.</Empty>}
    <div className="record-list">{filtered.map((p) => <article className="patient-card" key={p.id}>
      <div className="patient-card-header"><div className="identity"><span className="avatar">{initials(p.name)}</span><div><h3>{p.name}</h3><p className="muted">{p.email}</p></div></div><span className="count-pill">{list(p.records).length} notes</span></div>
      <h4>Demo Note History</h4>
      {!list(p.records).length && <p className="inline-info">No demo notes available.</p>}
      {list(p.records).map((r) => <div className="note-card" key={r.id}>
        <div className="note-heading"><strong>{r.createdBy || "Not specified"}</strong><small>Updated: {formatTimestamp(r.updatedAt)}</small></div>
        <p className="note-text">{r.demoNote}</p>
        {(user.role === "admin" || r.doctorName === user.name) && <Button variant="secondary" className="small-button" disabled={action.busy} onClick={() => startEdit(p, r)}>Edit Demo Note</Button>}
      </div>)}
    </article>)}</div>
  </Section>;
}

function Notifications({ token, resource }) {
  const items = list(resource.data?.notifications);
  const [readingId, setReadingId] = useState("");
  const action = useAction();
  async function markRead(id) {
    setReadingId(id);
    await action.run(async () => {
      await api(`/notifications/${encodeURIComponent(id)}/read`, { token, method: "PATCH" });
      return afterSave("Notification marked as read.", await resource.reload());
    });
    setReadingId("");
  }
  return <Section id="notifications" title="My Notifications" icon="●" description="Appointment status updates."
    action={<><span className="count-pill">{items.filter((n) => !n.read).length} unread</span><Button variant="secondary" busy={resource.loading} onClick={resource.reload} disabled={action.busy}>Refresh</Button></>}>
    <ResourceFeedback resource={resource} label="Loading notifications..." /><Feedback result={action.result} />
    {!resource.loading && !resource.error && !items.length && <Empty icon="●" title="No notifications yet">Appointment updates will appear here.</Empty>}
    <div className="notification-list">{items.map((n) => <article className={`notification-card ${n.read ? "is-read" : "is-unread"}`} key={n.id}>
      <span className={`notification-icon status-${String(n.status || "pending").toLowerCase()}`} aria-hidden="true">{n.status === "Cancelled" ? "×" : ["Confirmed", "Completed"].includes(n.status) ? "✓" : "●"}</span>
      <div className="notification-content"><div className="notification-heading"><h3>{n.title || "Appointment Update"}</h3>{!n.read && <span className="unread-dot" aria-label="Unread" />}</div>
        <p>{n.message}</p><div className="notification-meta"><Status value={n.status} />{n.createdAt && <small>{formatTimestamp(n.createdAt)}</small>}</div>
        <div className="notification-footer"><small>{n.read ? "✓ Read" : "Unread"}</small>{!n.read && <Button variant="secondary" className="small-button" disabled={action.busy} busy={action.busy && readingId === n.id} busyText="Updating..." onClick={() => markRead(n.id)}>Mark as Read</Button>}</div>
      </div>
    </article>)}</div>
  </Section>;
}

function ProfileBanner({ name, subtitle, role }) {
  return <div className="profile-banner"><span className="avatar profile-avatar">{initials(name)}</span><div><h2>{name}</h2>{subtitle && <p>{subtitle}</p>}<span className="profile-role">{titleCase(role)} Account</span></div></div>;
}
function PatientProfile({ user, token }) {
  const resource = useResource("/profile", token, { automatic: false });
  const profile = resource.data?.profile;
  const [form, setForm] = useState({ phone: "", address: "" });
  const action = useAction();
  useEffect(() => {
    if (profile) setForm({ phone: profile.phone || "", address: profile.address || "" });
  }, [profile]);
  async function saveProfile(event) {
    event.preventDefault();
    await action.run(async () => {
      await api("/profile", { token, method: "PATCH", body: form });
      return afterSave("Profile updated successfully!", await resource.reload());
    });
  }
  return <section id="patient-profile" className="panel profile-panel">
    <ProfileBanner name={profile?.name || user.name} subtitle={profile?.email || user.email} role="patient" />
    <div className="profile-content">
      <div className="section-header"><div className="section-heading"><h2>My Patient Profile</h2><p>View and update your contact details.</p></div><Button variant="secondary" busy={resource.loading} disabled={action.busy} onClick={() => { action.clear(); resource.reload(); }}>{profile ? "Refresh Profile" : "View My Profile"}</Button></div>
      <ResourceFeedback resource={resource} label="Loading patient profile..." />
      {!profile && !resource.loading && !resource.error && <Empty icon="♙" title="View your profile">Click View My Profile to load your details.</Empty>}
      {profile && <form onSubmit={saveProfile} className="form-stack">
        <fieldset disabled={action.busy || resource.loading}>
          <div className="subpanel"><h3>Personal Information</h3><div className="fields-grid">
            <Field label="Full Name"><input value={profile.name || ""} readOnly /></Field>
            <Field label="Email Address"><input type="email" value={profile.email || ""} readOnly /></Field>
          </div><p className="muted fine-print">Name and email are read-only.</p></div>
          <div className="subpanel form-stack"><h3>Contact Information</h3>
            <Field label="Phone Number"><input type="tel" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Enter fictional phone number" autoComplete="tel" /></Field>
            <Field label="Address"><textarea rows={4} maxLength={300} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Enter fictional address" autoComplete="street-address" /></Field>
          </div>
          <div className="button-row end"><Button type="submit" busy={action.busy} busyText="Saving profile...">Save Profile</Button></div>
        </fieldset>
      </form>}
      <Feedback result={action.result} />
    </div>
  </section>;
}

function DoctorProfile({ user, token }) {
  const resource = useResource("/doctor-profile", token, { automatic: false });
  const profile = resource.data?.profile;
  return <section id="doctor-profile" className="panel profile-panel professional-doctor-profile">
    <ProfileBanner name={profile?.name || user.name} subtitle={profile?.specialty || ""} role="doctor" />
    <div className="profile-content">
      <div className="section-header"><div className="section-heading"><h2>My Doctor Profile</h2><p>View your professional information.</p></div><Button variant="secondary" busy={resource.loading} onClick={resource.reload}>{profile ? "Refresh Profile" : "View My Profile"}</Button></div>
      <ResourceFeedback resource={resource} label="Loading doctor profile..." />
      {!profile && !resource.loading && !resource.error && <Empty icon="✚" title="View your doctor profile">Click View My Profile to load your professional details.</Empty>}
      {profile && <>
        <div className="doctor-profile-summary-grid">
          <StatCard label="Specialty" value={profile.specialty || "Not specified"} icon="✚" />
          <StatCard label="Experience" value={profile.experience || "Not specified"} tone="blue" icon="★" />
          <StatCard label="Consultation Hours" value={profile.availableTime || "Not specified"} tone="amber" icon="◷" />
          <StatCard label="Account Role" value="Doctor" tone="purple" icon="♙" />
        </div>
        <div className="subpanel"><h3>Professional Information</h3><dl className="detail-list profile-details">
          {[["Full Name", profile.name], ["Email Address", user.email], ["Specialization", profile.specialty], ["Experience", profile.experience], ["Available Hours", profile.availableTime], ["Account Type", "Doctor"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not available"}</dd></div>)}
        </dl></div>
        <Feedback result={feedback("info", "Professional details are managed by the hospital administrator.")} />
      </>}
    </div>
  </section>;
}

function Reports({ resource, usersResource, doctorsResource }) {
  const data = resource.data;
  const stats = data?.statusStatistics || {};
  const doctors = list(data?.doctorStatistics);
  const total = Number(data?.totalAppointments) || 0;
  async function refreshReports() {
    await Promise.all([resource.reload(), usersResource.reload(), doctorsResource.reload()]);
  }
  return <Section id="reports" title="Appointment Reports & Statistics" icon="▥" description="Monitor appointment activity and registered accounts."
    action={<Button variant="secondary" busy={resource.loading} onClick={refreshReports}>Refresh Reports</Button>}>
    <ResourceFeedback resource={resource} label="Loading appointment reports..." />
    <div className="report-overview">
      <StatCard label="Total Registered Users" value={usersResource.data ? list(usersResource.data.users).length : "—"} tone="purple" icon="♙" />
      <StatCard label="Total Doctors" value={doctorsResource.data ? list(doctorsResource.data.doctors).length : "—"} tone="teal" icon="✚" />
    </div>
    {(usersResource.error || doctorsResource.error) && <Feedback result={feedback("warning", "Some account totals could not be loaded. Refresh reports to try again.")} />}
    {data && <>
      <div className="stats-grid report-stats"><StatCard label="Total Appointments" value={data.totalAppointments} />
        {STATUSES.map((s, i) => <StatCard key={s} label={s} value={stats[s.toLowerCase()] ?? 0} tone={["amber", "blue", "green", "red"][i]} icon={["◷", "✓", "✓", "×"][i]} />)}
      </div>
      <div className="subpanel"><h3>Appointments by Doctor</h3>
        {!doctors.length ? <Empty icon="▥" title="No appointment activity" /> :
          <div className="report-bars">{doctors.map((d, i) => <div className="report-bar-item" key={d.doctorName + i}>
            <div><strong>{d.doctorName}</strong><span>{d.count} appointments</span></div>
            <div className="bar-track"><div className="bar-fill" style={{ width: `${total > 0 ? Math.max(0, Math.min(100, (Number(d.count) || 0) / total * 100)) : 0}%` }} /></div>
          </div>)}</div>}
      </div>
    </>}
  </Section>;
}

// A new Dashboard instance is mounted for every login, so previous-account
// profiles, messages, filters, records and form values do not survive logout.
function Dashboard({ session, onLogout }) {
  const { token, dashboard } = session;
  const user = dashboard.user;
  const admin = user.role === "admin";
  const doctor = user.role === "doctor";
  const patient = user.role === "patient";
  const dashboardResource = useResource("/dashboard", token, { initial: dashboard, automatic: false });
  const doctorsResource = useResource(admin || patient ? "/doctors" : null, token);
  const usersResource = useResource(admin ? "/users" : null, token);
  const recordsResource = useResource(admin || doctor ? "/patient-records" : null, token);
  const reportsResource = useResource(admin ? "/reports" : null, token);
  const notificationsResource = useResource(patient ? "/notifications" : null, token);
  const appointments = list(dashboardResource.data?.appointments);
  async function refreshRelated() {
    const jobs = [dashboardResource.reload()];
    if (admin) jobs.push(reportsResource.reload());
    if (admin || doctor) jobs.push(recordsResource.reload());
    if (patient) jobs.push(notificationsResource.reload());
    return (await Promise.all(jobs)).every(Boolean);
  }
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return <div className="medicare-app dashboard-page">
    <Sidebar user={user} unread={list(notificationsResource.data?.notifications).filter((n) => !n.read).length} onLogout={onLogout} />
    <main className="dashboard-content" id="dashboard-home">
      <header className="dashboard-topbar">
        <div><p className="eyebrow">MediCare / Dashboard</p><h1>Welcome, {user.name}!</h1><p className="muted">{admin ? "Manage hospital operations and registered accounts." : doctor ? "Manage your appointments and patient records." : "Manage your appointments and healthcare information."}</p></div>
        <div className="header-meta"><RoleBadge role={user.role} /><span>{date}</span></div>
      </header>
      <Stats appointments={appointments} user={user} />
      {patient && <Booking user={user} token={token} doctorsResource={doctorsResource} refreshRelated={refreshRelated} />}
      <AppointmentTable user={user} appointments={appointments} resource={dashboardResource} refreshRelated={refreshRelated} token={token} />
      {admin && <><DoctorManagement token={token} resource={doctorsResource} refreshUsers={usersResource.reload} /><RegisteredUsers resource={usersResource} /></>}
      {(admin || doctor) && <PatientRecords user={user} token={token} resource={recordsResource} />}
      {admin && <Reports resource={reportsResource} usersResource={usersResource} doctorsResource={doctorsResource} />}
      {patient && <><Notifications token={token} resource={notificationsResource} /><PatientProfile user={user} token={token} /></>}
      {doctor && <DoctorProfile user={user} token={token} />}
      <footer className="dashboard-footer">MediCare · College demonstration system · Fictional data only</footer>
    </main>
  </div>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [authMessage, setAuthMessage] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setRestoring(false); return; }
    api("/dashboard", { token, signal: controller.signal }).then((dashboard) => {
      if (controller.signal.aborted) return;
      if (!ROLES.includes(dashboard.user?.role)) throw new Error("Invalid account role.");
      setSession({ token, dashboard });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      localStorage.removeItem(TOKEN_KEY);
      setAuthMessage(feedback("error", errorText(error)));
    }).finally(() => {
      if (!controller.signal.aborted) setRestoring(false);
    });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    function expireSession() {
      localStorage.removeItem(TOKEN_KEY);
      setSession(null);
      setAuthMessage(feedback("error", "Your login session has expired. Please sign in again."));
    }
    window.addEventListener("medicare:session-expired", expireSession);
    return () => window.removeEventListener("medicare:session-expired", expireSession);
  }, []);
  function login(token, dashboard) {
    localStorage.setItem(TOKEN_KEY, token);
    setAuthMessage(null);
    setSession({ token, dashboard });
    window.scrollTo(0, 0);
  }
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setSession(null);
    setAuthMessage(feedback("info", "You have logged out."));
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
  }
  if (restoring) return <div className="medicare-app startup-screen"><div><span className="brand-mark">✚</span><h1>MediCare</h1><Loading>Restoring your session...</Loading></div></div>;
  if (!session) return <AuthScreen onLogin={login} initialMessage={authMessage} />;
  return <Dashboard key={session.token} session={session} onLogout={logout} />;
}
